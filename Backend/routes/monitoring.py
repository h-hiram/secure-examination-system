import json as _json
import logging
from datetime import datetime
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt
from models import ExamAttempt, MonitoringEvent
from extensions import db
from routes.attempts import _compute_auto_marks
from utils import current_user_id
from settings import get_int, get_warning_threshold

logger = logging.getLogger(__name__)
monitoring_bp = Blueprint("monitoring", __name__)

# Events that immediately increment warning_count
VIOLATION_TYPES = frozenset({
    "nearby_devices_detected",
    "copy_attempt",
    "paste_attempt",
    "context_menu",
})

# Events that escalate only after SOFT_WARNING_THRESHOLD occurrences
SOFT_WARNING_TYPES = frozenset({
    "multiple_faces_detected",
    "no_face_detected",
    "tab_switch",
    "window_blur",
    "away_from_camera",
    "background_person_detected",
})
SOFT_WARNING_THRESHOLD = 3



def _is_violation(event_type: str, attempt_id: int) -> bool:
    """Return True if this event should increment warning_count now."""
    if event_type in VIOLATION_TYPES:
        return True
    if event_type in SOFT_WARNING_TYPES:
        # Count includes the row we just flushed, so >= means Nth occurrence
        count = MonitoringEvent.query.filter_by(
            attempt_id=attempt_id, event_type=event_type
        ).count()
        return count >= SOFT_WARNING_THRESHOLD
    return False


def _lock_attempt(attempt, threshold: int) -> None:
    attempt.is_locked = True
    attempt.lock_reason = f"Warning threshold ({threshold}) reached."
    attempt.submitted_at = datetime.utcnow()
    _compute_auto_marks(attempt)


@monitoring_bp.route("/log", methods=["POST"])
@jwt_required()
def log_event():
    """Single monitoring event from client."""
    data = request.get_json() or {}
    attempt_id = data.get("attempt_id")
    event_id = data.get("event_id")

    if not attempt_id:
        return jsonify({"error": "attempt_id required."}), 400
    attempt = ExamAttempt.query.get(attempt_id)
    if not attempt or attempt.user_id != current_user_id():
        return jsonify({"error": "Attempt not found."}), 404
    if attempt.submitted_at or attempt.is_locked:
        return jsonify({"message": "Ignored (already submitted/locked)."}), 200

    # Deduplication by event_id
    if event_id and MonitoringEvent.query.filter_by(
        attempt_id=attempt_id, event_id=event_id
    ).first():
        return jsonify({
            "warning_count": attempt.warning_count,
            "warning_threshold": get_warning_threshold(),
            "is_locked": attempt.is_locked,
            "message": "Duplicate event ignored.",
        }), 200

    event_type = (data.get("event_type") or "").strip()
    if not event_type:
        return jsonify({"error": "event_type required."}), 400

    # Rate-limit: skip if same event type fired within last 5 seconds
    last_event = (
        MonitoringEvent.query
        .filter_by(attempt_id=attempt_id, event_type=event_type)
        .order_by(MonitoringEvent.created_at.desc())
        .first()
    )
    if last_event and (datetime.utcnow() - last_event.created_at).total_seconds() < 5:
        return jsonify({
            "warning_count": attempt.warning_count,
            "warning_threshold": get_warning_threshold(),
            "is_locked": attempt.is_locked,
            "message": "Rate limited.",
        }), 200

    details = data.get("details")
    if isinstance(details, dict):
        details = _json.dumps(details)
    confidence = data.get("confidence")
    client_timestamp = data.get("client_timestamp")

    try:
        ev = MonitoringEvent(
            attempt_id=attempt_id,
            event_type=event_type,
            details=details,
            confidence=confidence,
            client_timestamp=client_timestamp,
            event_id=event_id,
        )
        db.session.add(ev)
        db.session.flush()  # flush so _is_violation count sees the new row

        threshold = get_warning_threshold()
        was_hard_violation = False
        if _is_violation(event_type, attempt_id):
            attempt.warning_count = (attempt.warning_count or 0) + 1
            was_hard_violation = True
            logger.warning(
                "Monitoring violation: attempt_id=%s event_type=%s warning_count=%s",
                attempt_id, event_type, attempt.warning_count,
            )
            if event_type == "nearby_devices_detected":
                logger.error(
                    "Nearby device(s) detected: attempt_id=%s details=%s",
                    attempt_id, details or "",
                )
        elif event_type in SOFT_WARNING_TYPES:
            count = MonitoringEvent.query.filter_by(
                attempt_id=attempt_id, event_type=event_type
            ).count()
            logger.info(
                "Soft warning logged: attempt_id=%s event_type=%s occurrence=%s/%s",
                attempt_id, event_type, count, SOFT_WARNING_THRESHOLD,
            )

        if attempt.warning_count >= threshold:
            _lock_attempt(attempt, threshold)

        db.session.commit()
        return jsonify({
            "warning_count": attempt.warning_count,
            "warning_threshold": threshold,
            "is_locked": attempt.is_locked,
            "was_hard_violation": was_hard_violation,
            "is_soft_warning": not was_hard_violation and event_type in SOFT_WARNING_TYPES
        })
    except Exception:
        db.session.rollback()
        logger.exception(
            "Failed to log monitoring event: attempt_id=%s event_type=%s",
            attempt_id, event_type,
        )
        return jsonify({"error": "Failed to record event. Please try again."}), 500


@monitoring_bp.route("/batch", methods=["POST"])
@jwt_required()
def log_batch():
    """Offline sync: multiple events. Single WHERE IN dedup instead of N queries."""
    data = request.get_json() or {}
    attempt_id = data.get("attempt_id")
    if not attempt_id:
        return jsonify({"error": "attempt_id required."}), 400
    attempt = ExamAttempt.query.get(attempt_id)
    if not attempt or attempt.user_id != current_user_id():
        return jsonify({"error": "Attempt not found."}), 404

    events = data.get("events") or []
    threshold = get_warning_threshold()

    # Single dedup query instead of N separate queries
    incoming_ids = [e.get("event_id") for e in events if e.get("event_id")]
    existing_ids: set = set()
    if incoming_ids:
        rows = (
            MonitoringEvent.query
            .with_entities(MonitoringEvent.event_id)
            .filter(
                MonitoringEvent.attempt_id == attempt_id,
                MonitoringEvent.event_id.in_(incoming_ids),
            )
            .all()
        )
        existing_ids = {r[0] for r in rows}

    try:
        for e in events:
            if attempt.submitted_at or attempt.is_locked:
                break

            event_type = (e.get("event_type") or "").strip()
            event_id = e.get("event_id")

            if event_id and event_id in existing_ids:
                continue  # already persisted

            details = e.get("details")
            if isinstance(details, dict):
                details = _json.dumps(details)

            ev = MonitoringEvent(
                attempt_id=attempt_id,
                event_type=event_type,
                details=details,
                confidence=e.get("confidence"),
                client_timestamp=e.get("client_timestamp"),
                event_id=event_id,
            )
            db.session.add(ev)
            db.session.flush()

            if _is_violation(event_type, attempt_id):
                attempt.warning_count = (attempt.warning_count or 0) + 1
                logger.warning(
                    "Monitoring violation (batch): attempt_id=%s event_type=%s",
                    attempt_id, event_type,
                )

            if attempt.warning_count >= threshold:
                _lock_attempt(attempt, threshold)
                attempt.lock_reason = f"Warning threshold ({threshold}) reached (sync)."
                break

        db.session.commit()
        return jsonify({
            "warning_count": attempt.warning_count,
            "warning_threshold": threshold,
            "is_locked": attempt.is_locked,
            "submitted_at": attempt.submitted_at.isoformat() if attempt.submitted_at else None,
        })
    except Exception:
        db.session.rollback()
        logger.exception("Failed to log monitoring batch: attempt_id=%s", attempt_id)
        return jsonify({"error": "Failed to sync violations."}), 500


@monitoring_bp.route("/attempt/<int:attempt_id>/events", methods=["GET"])
@jwt_required()
def get_events(attempt_id):
    """Paginated event log for an attempt (admin or own student)."""
    attempt = ExamAttempt.query.get(attempt_id)
    if not attempt:
        return jsonify({"error": "Attempt not found."}), 404
    uid = current_user_id()
    role = get_jwt().get("role")
    if role == "student" and attempt.user_id != uid:
        return jsonify({"error": "Access denied."}), 403
    if role == "exam_admin" and attempt.exam.created_by_id != uid:
        return jsonify({"error": "Access denied."}), 403

    page = request.args.get("page", 1, type=int)
    per_page = min(request.args.get("per_page", 100, type=int), 500)
    pagination = (
        MonitoringEvent.query
        .filter_by(attempt_id=attempt_id)
        .order_by(MonitoringEvent.created_at)
        .paginate(page=page, per_page=per_page, error_out=False)
    )
    return jsonify({
        "items": [e.to_dict() for e in pagination.items],
        "total": pagination.total,
        "pages": pagination.pages,
        "current_page": pagination.page,
    })
