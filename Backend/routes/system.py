from datetime import datetime, timedelta
import json as _json
import logging

from flask import Blueprint, jsonify, current_app, request
from flask_jwt_extended import jwt_required, get_jwt
from sqlalchemy.orm import joinedload

from models import User, Exam, ExamAttempt, MonitoringEvent
from extensions import db
from settings import get_int, set_setting

system_bp = Blueprint("system", __name__)
logger = logging.getLogger(__name__)


@system_bp.route("/stats", methods=["GET"])
@jwt_required()
def get_system_stats():
    """System-wide stats for system admin dashboard."""
    if get_jwt().get("role") != "system_admin":
        return jsonify({"error": "Unauthorized"}), 403
        
    total_users = User.query.count()
    total_students = User.query.filter_by(role="student").count()
    total_exam_admins = User.query.filter_by(role="exam_admin").count()
    total_exams = Exam.query.count()
    total_attempts = ExamAttempt.query.count()
    
    # Optimize active_exams count: filter in SQL as much as possible
    now = datetime.utcnow()
    from sqlalchemy import and_, or_
    from models import Exam as ExamModel
    
    # Exams that started in the past and either have an end_at in the future 
    # OR have no end_at (we'll check duration in Python for those, but it's much fewer rows)
    potential_active = ExamModel.query.with_entities(ExamModel.start_at, ExamModel.end_at, ExamModel.duration_minutes).filter(
        and_(
            ExamModel.start_at <= now,
            or_(
                ExamModel.end_at >= now,
                ExamModel.end_at.is_(None)
            )
        )
    ).all()

    active_exams = 0
    for start_at, end_at, duration_minutes in potential_active:
        if end_at:
            active_exams += 1
        else:
            effective_end = start_at + timedelta(minutes=duration_minutes or 0)
            if now <= effective_end:
                active_exams += 1
    
    return jsonify({
        "total_users": total_users,
        "total_students": total_students,
        "total_exam_admins": total_exam_admins,
        "total_exams": total_exams,
        "total_attempts": total_attempts,
        "active_exams": active_exams
    })


@system_bp.route("/warning-threshold", methods=["GET"])
def get_warning_threshold():
    """Public (or authenticated) endpoint for global warning threshold."""
    threshold = get_int("WARNING_THRESHOLD", getattr(current_app.config, "WARNING_THRESHOLD", 5))
    return jsonify({"warning_threshold": threshold})

@system_bp.route("/settings", methods=["GET", "PUT"])
@jwt_required()
def system_settings():
    if get_jwt().get("role") != "system_admin":
        return jsonify({"error": "Unauthorized"}), 403

    defaults = {
        "warning_threshold": getattr(current_app.config, "WARNING_THRESHOLD", 5),
        "results_release_delay_minutes": getattr(current_app.config, "RESULTS_RELEASE_DELAY_MINUTES", 10),
        "instructions": [
            "Do not switch tabs or leave this page during the exam. Tab switching is monitored and will result in warnings.",
            "Do not copy, paste, or use the right-click context menu. These actions are monitored.",
            "Keep your face visible to the webcam. Presence monitoring may be used to detect more than one person.",
            "Do not use additional devices or attempt to circumvent monitoring. Nearby device detection may be used.",
            "The exam runs with strict integrity rules. Reaching the warning limit will lock your session and auto-submit your current answers.",
            "If you lose internet connection, an Offline banner will appear. You may continue answering; answers will sync when connection is restored. Fairness rules apply for network disruptions.",
        ],
        "consent_notice": "By starting this exam, you consent to the above monitoring and rules. You must accept to proceed.",
    }

    if request.method == "GET":
        from settings import get_setting
        stored_inst = get_setting("SYSTEM_INSTRUCTIONS")
        inst_list = _json.loads(stored_inst) if stored_inst else defaults["instructions"]
        consent = get_setting("SYSTEM_CONSENT_NOTICE") or defaults["consent_notice"]

        return jsonify({
            "warning_threshold": get_int("WARNING_THRESHOLD", defaults["warning_threshold"]),
            "results_release_delay_minutes": get_int("RESULTS_RELEASE_DELAY_MINUTES", defaults["results_release_delay_minutes"]),
            "instructions": inst_list,
            "consent_notice": consent,
        })

    data = request.get_json() or {}
    try:
        wt = data.get("warning_threshold")
        rr = data.get("results_release_delay_minutes")
        inst = data.get("instructions")
        consent = data.get("consent_notice")
        
        if wt is not None:
            set_setting("WARNING_THRESHOLD", str(max(1, int(wt))))
        if rr is not None:
            set_setting("RESULTS_RELEASE_DELAY_MINUTES", str(max(0, int(rr))))
        if inst is not None:
            if isinstance(inst, str):
                inst = [i.strip() for i in inst.split("\n") if i.strip()]
            set_setting("SYSTEM_INSTRUCTIONS", _json.dumps(inst))
        if consent is not None:
            set_setting("SYSTEM_CONSENT_NOTICE", str(consent))
            
        db.session.commit()
    except Exception as e:
        logger.error(f"Failed to save settings: {e}")
        return jsonify({"error": "Invalid settings payload."}), 400

    return jsonify({"message": "Settings saved successfully."})


@system_bp.route("/audit-logs", methods=["GET"])
@jwt_required()
def audit_logs():
    """System-wide monitoring events feed (system admin only)."""
    if get_jwt().get("role") != "system_admin":
        return jsonify({"error": "Unauthorized"}), 403

    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 50, type=int)
    event_type = (request.args.get("event_type") or "").strip()

    query = MonitoringEvent.query.options(
        joinedload(MonitoringEvent.attempt).joinedload(ExamAttempt.exam),
        joinedload(MonitoringEvent.attempt).joinedload(ExamAttempt.user)
    ).order_by(MonitoringEvent.created_at.desc())

    if event_type:
        query = query.filter(MonitoringEvent.event_type == event_type)

    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    items = []
    for e in pagination.items:
        a = e.attempt
        items.append({
            "id": e.id,
            "event_type": e.event_type,
            "details": e.details,
            "confidence": e.confidence,
            "created_at": e.created_at.isoformat() if e.created_at else None,
            "attempt_id": e.attempt_id,
            "exam": {"id": a.exam.id, "title": a.exam.title, "unit_code": a.exam.unit_code, "exam_code": a.exam.exam_code} if a and a.exam else None,
            "student": {"id": a.user.id, "full_name": a.user.full_name, "registration_number": a.user.registration_number} if a and a.user else None,
        })

    return jsonify({
        "items": items,
        "total": pagination.total,
        "pages": pagination.pages,
        "current_page": pagination.page,
    })


@system_bp.route("/alerts", methods=["GET"])
@jwt_required()
def alerts():
    """High-signal alerts derived from attempts + monitoring events."""
    if get_jwt().get("role") != "system_admin":
        return jsonify({"error": "Unauthorized"}), 403

    limit = request.args.get("limit", 30, type=int)
    limit = max(1, min(limit, 200))

    now = datetime.utcnow()
    threshold = get_int("WARNING_THRESHOLD", getattr(current_app.config, "WARNING_THRESHOLD", 5))

    # Active exams: filter in SQL first (start_at <= now), then check end in Python
    exam_rows = (
        Exam.query
        .with_entities(
            Exam.id, Exam.title, Exam.unit_code, Exam.exam_code,
            Exam.start_at, Exam.end_at, Exam.duration_minutes
        )
        .filter(Exam.start_at <= now)
        .all()
    )
    active_exam_ids = set()
    for eid, _title, _unit, _code, start_at, end_at, duration in exam_rows:
        effective_end = end_at or (start_at + timedelta(minutes=duration or 0))
        if start_at <= now <= effective_end:
            active_exam_ids.add(eid)

    # Locked attempts in active exams
    locked_attempts = ExamAttempt.query.options(joinedload(ExamAttempt.user), joinedload(ExamAttempt.exam))\
        .filter(ExamAttempt.is_locked.is_(True))\
        .order_by(ExamAttempt.updated_at.desc())\
        .limit(limit)\
        .all()

    locked_items = []
    for a in locked_attempts:
        locked_items.append({
            "type": "attempt_locked",
            "attempt_id": a.id,
            "created_at": a.updated_at.isoformat() if a.updated_at else None,
            "message": a.lock_reason or "Attempt locked.",
            "warning_count": a.warning_count,
            "warning_threshold": threshold,
            "exam": {"id": a.exam.id, "title": a.exam.title, "unit_code": a.exam.unit_code, "exam_code": a.exam.exam_code} if a.exam else None,
            "student": {"id": a.user.id, "full_name": a.user.full_name, "registration_number": a.user.registration_number} if a.user else None,
        })

    # Recent high-severity monitoring events
    severe_types = ("nearby_devices_detected", "multiple_faces_detected", "no_face_detected")
    severe_events = MonitoringEvent.query.options(
        joinedload(MonitoringEvent.attempt).joinedload(ExamAttempt.exam),
        joinedload(MonitoringEvent.attempt).joinedload(ExamAttempt.user),
    ).filter(MonitoringEvent.event_type.in_(severe_types))\
     .order_by(MonitoringEvent.created_at.desc())\
     .limit(limit)\
     .all()

    severe_items = []
    for e in severe_events:
        a = e.attempt
        severe_items.append({
            "type": "integrity_event",
            "event_id": e.id,
            "event_type": e.event_type,
            "details": e.details,
            "created_at": e.created_at.isoformat() if e.created_at else None,
            "attempt_id": e.attempt_id,
            "exam": {"id": a.exam.id, "title": a.exam.title, "unit_code": a.exam.unit_code, "exam_code": a.exam.exam_code} if a and a.exam else None,
            "student": {"id": a.user.id, "full_name": a.user.full_name, "registration_number": a.user.registration_number} if a and a.user else None,
        })

    return jsonify({
        "warning_threshold": threshold,
        "items": (severe_items + locked_items)[:limit],
    })


@system_bp.route("/instructions", methods=["GET"])
def get_instructions():
    """Standard system instructions for students before exam."""
    from settings import get_setting
    
    defaults = [
        "Do not switch tabs or leave this page during the exam. Tab switching is monitored and will result in warnings.",
        "Do not copy, paste, or use the right-click context menu. These actions are monitored.",
        "Keep your face visible to the webcam. Presence monitoring may be used to detect more than one person.",
        "Do not use additional devices or attempt to circumvent monitoring. Nearby device detection may be used.",
        "The exam runs with strict integrity rules. Reaching the warning limit will lock your session and auto-submit your current answers.",
        "If you lose internet connection, an Offline banner will appear. You may continue answering; answers will sync when connection is restored. Fairness rules apply for network disruptions.",
    ]
    
    stored_inst = get_setting("SYSTEM_INSTRUCTIONS")
    inst_list = _json.loads(stored_inst) if stored_inst else defaults
    consent = get_setting("SYSTEM_CONSENT_NOTICE") or "By starting this exam, you consent to the above monitoring and rules. You must accept to proceed."
    
    return jsonify({
        "instructions": inst_list,
        "consent_notice": consent,
    })
