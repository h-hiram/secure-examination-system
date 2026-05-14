import json
from datetime import datetime, timedelta
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from models import User, Exam, Question, QuestionOption, ExamAttempt, Answer
from extensions import db
from utils import current_user_id
from settings import get_int, get_warning_threshold

attempts_bp = Blueprint("attempts", __name__)

@attempts_bp.route("/start/<int:exam_id>", methods=["POST"])
@jwt_required()
def start_attempt(exam_id):
    if get_jwt().get("role") != "student":
        return jsonify({"error": "Students only."}), 403
    exam = Exam.query.get(exam_id)
    if not exam:
        return jsonify({"error": "Exam not found."}), 404

    uid = current_user_id()
    if uid is None:
        return jsonify({"error": "Invalid session."}), 403

    existing = ExamAttempt.query.filter_by(exam_id=exam_id, user_id=uid).first()

    # --- Unlocked attempt: allow resume even if exam window has ended ---
    if existing and existing.is_locked is False and existing.personal_deadline is not None and not existing.submitted_at:
        if datetime.utcnow() <= existing.personal_deadline:
            # Student has a valid personal window - return attempt so they can resume
            out = existing.to_dict(include_answers=True)
            out["questions_order"] = _stable_question_order(exam, existing.id)
            out["warning_threshold"] = get_warning_threshold()
            return jsonify(out)
        else:
            # Personal window expired - auto-submit for them
            if not existing.submitted_at:
                existing.submitted_at = datetime.utcnow()
                _compute_auto_marks(existing)
                db.session.commit()
            return jsonify({"error": "Your personal exam window has expired and the attempt has been submitted.", "attempt": existing.to_dict()}), 400

    # Normal flow: exam must be active
    if exam.status() != "active":
        return jsonify({"error": "Exam is not active. You can start only when status is Active."}), 400

    if existing:
        if existing.is_locked:
            return jsonify({"error": "Your attempt was locked.", "attempt": existing.to_dict()}), 400
        if not existing.submitted_at:
            out = existing.to_dict(include_answers=True)
            out["questions_order"] = _stable_question_order(exam, existing.id)
            out["warning_threshold"] = get_warning_threshold()
            return jsonify(out)
    started_at = datetime.utcnow()
    attempt = ExamAttempt(exam_id=exam_id, user_id=uid, started_at=started_at)
    db.session.add(attempt)
    db.session.commit()

    attempt_dict = attempt.to_dict(include_answers=True)
    attempt_dict["questions_order"] = _stable_question_order(exam, attempt.id)
    attempt_dict["warning_threshold"] = get_warning_threshold()
    return jsonify(attempt_dict)


def _stable_question_order(exam, attempt_id: int) -> list:
    """
    Deterministic shuffle seeded by attempt_id so the same attempt always
    returns the same question order — no DB column required.
    """
    import random as _random
    qids = [q.id for q in exam.questions]
    rng = _random.Random(attempt_id)
    rng.shuffle(qids)
    return qids


@attempts_bp.route("/<int:attempt_id>", methods=["GET"])
@jwt_required()
def get_attempt(attempt_id):
    attempt = ExamAttempt.query.get(attempt_id)
    if not attempt:
        return jsonify({"error": "Attempt not found."}), 404
    uid = current_user_id()
    role = get_jwt().get("role")
    if role == "student" and attempt.user_id != uid:
        return jsonify({"error": "Access denied."}), 403
    if role == "exam_admin" and attempt.exam.created_by_id != uid:
        return jsonify({"error": "Access denied."}), 403
    out = attempt.to_dict(include_answers=True)
    if attempt.exam:
        out["questions_order"] = _stable_question_order(attempt.exam, attempt.id)
    out["warning_threshold"] = get_warning_threshold()
    return jsonify(out)


@attempts_bp.route("/<int:attempt_id>/answers", methods=["GET", "POST"])
@jwt_required()
def save_answers(attempt_id):
    attempt = ExamAttempt.query.get(attempt_id)
    if not attempt or attempt.user_id != current_user_id():
        return jsonify({"error": "Attempt not found."}), 404
    if attempt.is_locked or attempt.submitted_at:
        return jsonify({"error": "Cannot modify locked or submitted attempt."}), 400
    # Allow saves if exam is ended BUT student has a valid personal deadline
    if attempt.exam and attempt.exam.status() == "ended":
        if attempt.personal_deadline and datetime.utcnow() <= attempt.personal_deadline:
            pass  # allowed - personal window is active
        else:
            return jsonify({"error": "The exam has ended. No further changes are allowed."}), 400
    if request.method == "GET":
        return jsonify([a.to_dict() for a in attempt.answers])
    data = request.get_json() or {}
    if isinstance(data, list):
        for item in data:
            _upsert_answer(attempt, item)
    else:
        _upsert_answer(attempt, data)
    db.session.commit()
    return jsonify({"message": "Saved."})


def _upsert_answer(attempt, item):
    qid = item.get("question_id")
    if not qid:
        return
    ans = Answer.query.filter_by(attempt_id=attempt.id, question_id=qid).first()
    if not ans:
        ans = Answer(attempt_id=attempt.id, question_id=qid)
    db.session.add(ans)
    if "value_text" in item:
        ans.value_text = item["value_text"]
    if "value_option_ids" in item:
        if isinstance(item["value_option_ids"], list):
            ans.value_option_ids = json.dumps(item["value_option_ids"])
        else:
            ans.value_option_ids = item["value_option_ids"]
    ans.updated_at = datetime.utcnow()


@attempts_bp.route("/<int:attempt_id>/submit", methods=["POST"])
@jwt_required()
def submit_attempt(attempt_id):
    attempt = ExamAttempt.query.get(attempt_id)
    if not attempt or attempt.user_id != current_user_id():
        return jsonify({"error": "Attempt not found."}), 404
    if attempt.submitted_at:
        return jsonify(attempt.to_dict()), 200
    if attempt.is_locked:
        return jsonify({"error": "Attempt was locked."}), 400
    # Allow submission within personal deadline even if exam has ended
    if attempt.exam and attempt.exam.status() == "ended":
        if not (attempt.personal_deadline and datetime.utcnow() <= attempt.personal_deadline):
            return jsonify({"error": "Your personal exam window has expired."}), 400
    attempt.submitted_at = datetime.utcnow()
    _compute_auto_marks(attempt)
    db.session.commit()
    return jsonify(attempt.to_dict())


def _compute_auto_marks(attempt):
    exam = attempt.exam
    if not exam:
        return
    total_auto = 0.0
    max_marks = 0.0
    for q in exam.questions:
        max_marks += q.marks
        if q.question_type in ("single_mcq", "multiple_mcq"):
            ans = Answer.query.filter_by(attempt_id=attempt.id, question_id=q.id).first()
            if not ans:
                # Create a blank answer for auto-grading if student skipped it
                ans = Answer(attempt_id=attempt.id, question_id=q.id, value_option_ids="[]")
                db.session.add(ans)
            
            is_correct = False
            if q.question_type == "single_mcq":
                try:
                    opt_ids = json.loads(ans.value_option_ids or "[]")
                    selected = opt_ids[0] if opt_ids else None
                    correct = next((o for o in q.options if o.is_correct), None)
                    if correct and selected == correct.id:
                        is_correct = True
                except Exception:
                    pass
            else:
                try:
                    opt_ids = set(json.loads(ans.value_option_ids or "[]"))
                    correct_ids = set(o.id for o in q.options if o.is_correct)
                    if opt_ids == correct_ids and len(correct_ids) > 0:
                        is_correct = True
                except Exception:
                    pass
            
            if is_correct:
                ans.marks_awarded = q.marks
                total_auto += q.marks
            else:
                ans.marks_awarded = 0.0
    attempt.total_marks_auto = total_auto
    attempt.max_marks = max_marks


@attempts_bp.route("/<int:attempt_id>/mark-subjective", methods=["PUT"])
@jwt_required()
def mark_subjective(attempt_id):
    if get_jwt().get("role") != "exam_admin":
        return jsonify({"error": "Exam admin only."}), 403
    attempt = ExamAttempt.query.get(attempt_id)
    if not attempt or attempt.exam.created_by_id != current_user_id():
        return jsonify({"error": "Attempt not found."}), 404

    # Block grading while the exam is still actively running
    if attempt.exam and attempt.exam.status() == "active":
        return jsonify({"error": "Cannot grade attempts while the examination is still in progress."}), 400
    
    # 1. Ensure MCQ auto-marks are calculated and saved to individual Answer records
    # This is crucial for exams submitted before the recent fixes.
    _compute_auto_marks(attempt)
    
    data = request.get_json() or {}
    marks_data = data.get("marks") or []
    
    # 2. Save the subjective marks provided by the lecturer
    for item in marks_data:
        qid = item.get("question_id")
        marks = item.get("marks_awarded")
        feedback = item.get("feedback")
        if qid is None:
            continue
            
        ans = Answer.query.filter_by(attempt_id=attempt.id, question_id=qid).first()
        if not ans:
            ans = Answer(attempt_id=attempt.id, question_id=qid)
            db.session.add(ans)
            
        if marks is not None:
            ans.marks_awarded = float(marks)
        if feedback is not None:
            ans.feedback = feedback
            
    # 3. Recalculate total manual marks by summing ALL awarded marks (MCQ + Subjective)
    db.session.flush()
    
    from sqlalchemy import func
    # Directly query the database for the sum to avoid relationship caching issues
    total_sum = db.session.query(func.sum(Answer.marks_awarded)).filter(Answer.attempt_id == attempt.id).scalar() or 0.0
            
    attempt.total_marks_manual = float(total_sum)
    db.session.commit()
    
    return jsonify(attempt.to_dict())


@attempts_bp.route("/stats", methods=["GET"])
@jwt_required()
def student_stats():
    uid = current_user_id()
    attempts = ExamAttempt.query.filter_by(user_id=uid).filter(ExamAttempt.submitted_at.isnot(None)).all()
    
    completed = len(attempts)
    graded = 0
    total_percentage = 0.0
    
    for a in attempts:
        if a.can_see_results(a.exam):
            total = (a.total_marks_manual if a.total_marks_manual is not None else a.total_marks_auto) or 0
            pct = round((total / (a.max_marks or 1)) * 100, 2) if a.max_marks else 0
            total_percentage += pct
            graded += 1
            
    avg = round(total_percentage / graded, 2) if graded > 0 else 0
    return jsonify({"completed": completed, "avg": avg})


@attempts_bp.route("/my-pending", methods=["GET"])
@jwt_required()
def my_pending():
    """
    Returns the current student's in-progress / personally-unlocked attempts.
    An attempt is "pending" when:
      - not yet submitted
      - not locked
      - the exam is still active  OR  the student has a future personal_deadline
    This endpoint is used by the student dashboard to surface "Resume" prompts.
    """
    uid = current_user_id()
    now = datetime.utcnow()

    attempts = (
        ExamAttempt.query
        .filter_by(user_id=uid)
        .filter(ExamAttempt.submitted_at.is_(None))
        .filter(ExamAttempt.is_locked.is_(False))
        .all()
    )

    out = []
    for a in attempts:
        exam = a.exam
        if not exam:
            continue
        exam_live = exam.status() == "active"
        has_personal_window = (
            a.personal_deadline is not None
            and a.personal_deadline > now
        )
        if exam_live or has_personal_window:
            d = a.to_dict()
            d["exam"] = {
                "id": exam.id,
                "title": exam.title,
                "unit_code": exam.unit_code,
                "exam_code": exam.exam_code,
                "status": exam.status(),
                "duration_minutes": exam.duration_minutes,
            }
            out.append(d)

    return jsonify({"items": out, "total": len(out)})


@attempts_bp.route("/my-results", methods=["GET"])
@jwt_required()
def my_results():
    uid = current_user_id()
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)
    
    query = ExamAttempt.query.filter_by(user_id=uid)\
        .filter(ExamAttempt.submitted_at.isnot(None))\
        .order_by(ExamAttempt.submitted_at.desc())
        
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)
    
    out = []
    for a in pagination.items:
        d = a.to_dict()
        if not a.can_see_results(a.exam):
            d["total_marks_auto"] = None
            d["total_marks_manual"] = None
            d["score_percentage"] = None
        else:
            total = (a.total_marks_manual if a.total_marks_manual is not None else a.total_marks_auto) or 0
            d["score_percentage"] = round((total / (a.max_marks or 1)) * 100, 2) if a.max_marks else 0
        d["exam"] = {
            "title": a.exam.title,
            "unit_code": a.exam.unit_code,
            "exam_code": a.exam.exam_code
        }
        out.append(d)
        
    return jsonify({
        "items": out,
        "total": pagination.total,
        "pages": pagination.pages,
        "current_page": pagination.page
    })


@attempts_bp.route("/<int:attempt_id>/unlock", methods=["POST"])
@jwt_required()
def unlock_attempt(attempt_id):
    """
    Exam admin re-opens a locked student attempt.
    - Requires a non-empty reason (min 10 chars).
    - Exam must have started (not not_started).
    - warning_count is PRESERVED — old violations still count.
    - submitted_at is cleared so the student can resume.
    - personal_deadline is set so only THIS student can work beyond the exam window.
    """
    if get_jwt().get("role") != "exam_admin":
        return jsonify({"error": "Exam admin only."}), 403

    attempt = ExamAttempt.query.get(attempt_id)
    if not attempt:
        return jsonify({"error": "Attempt not found."}), 404
    if attempt.exam.created_by_id != current_user_id():
        return jsonify({"error": "You can only unlock attempts for your own exams."}), 403

    exam_status = attempt.exam.status()
    if exam_status == "not_started":
        return jsonify({"error": "Cannot unlock an attempt before the exam has started."}), 400

    data = request.get_json() or {}
    reason = (data.get("reason") or "").strip()
    if not reason:
        return jsonify({"error": "A reason is required to unlock this attempt."}), 400
    if len(reason) < 10:
        return jsonify({"error": "Please provide a more descriptive reason (at least 10 characters)."}), 400

    if not attempt.is_locked and not attempt.submitted_at:
        return jsonify({"error": "This attempt is not locked, no action needed."}), 400

    now = datetime.utcnow()
    exam = attempt.exam

    provided_grace = data.get("grace_minutes")
    if provided_grace is not None:
        try:
            grace_minutes = int(provided_grace)
        except ValueError:
            grace_minutes = 60
    else:
        # Compute personal deadline:
        # - If exam is still active: give the remaining exam window (end_at - now), min 5 minutes
        # - If exam has ended: give the full exam duration from now
        if exam_status == "active" and exam.effective_end_at:
            remaining_ms = (exam.effective_end_at - now).total_seconds()
            grace_minutes = max(5, int(remaining_ms / 60))
        else:
            # Exam already ended — grant full duration from the moment of unlock
            grace_minutes = exam.duration_minutes or 60

    personal_deadline = now + timedelta(minutes=grace_minutes)

    # Reset warning_count so they don't get instantly locked again
    attempt.warning_count = 0
    attempt.is_locked = False
    attempt.submitted_at = None
    attempt.total_marks_auto = None
    attempt.total_marks_manual = None
    attempt.lock_reason = f"Unlocked by lecturer: {reason}"
    attempt.unlocked_at = now
    attempt.personal_deadline = personal_deadline

    import logging
    logger = logging.getLogger(__name__)
    logger.warning(
        "Attempt unlocked: attempt_id=%s exam_id=%s admin_id=%s reason=%r "
        "warning_count=%s personal_deadline=%s grace_minutes=%s",
        attempt_id, attempt.exam_id, current_user_id(), reason,
        attempt.warning_count, personal_deadline.isoformat(), grace_minutes,
    )

    db.session.commit()
    return jsonify({
        **attempt.to_dict(),
        "message": f"Attempt unlocked. Student has {grace_minutes} minutes to complete the exam.",
        "grace_minutes": grace_minutes,
        "warning_count": attempt.warning_count,
    })


@attempts_bp.route("/<int:attempt_id>/force-submit", methods=["POST"])
@jwt_required()
def force_submit(attempt_id):
    """
    Allows an exam admin to forcefully submit an attempt that is past its personal deadline
    or locked, so it can be graded.
    """
    if get_jwt().get("role") != "exam_admin":
        return jsonify({"error": "Exam admin only."}), 403
    attempt = ExamAttempt.query.get(attempt_id)
    if not attempt or attempt.exam.created_by_id != current_user_id():
        return jsonify({"error": "Attempt not found."}), 404

    # Ensure we don't overwrite an existing submission time
    if not attempt.submitted_at:
        attempt.submitted_at = datetime.utcnow()
        _compute_auto_marks(attempt)
        db.session.commit()
        
    return jsonify(attempt.to_dict())


@attempts_bp.route("/<int:attempt_id>", methods=["DELETE"])
@jwt_required()
def delete_attempt(attempt_id):
    """
    Completely deletes a student's attempt, allowing them to retake the exam from scratch.
    Danger zone action.
    """
    if get_jwt().get("role") != "exam_admin":
        return jsonify({"error": "Exam admin only."}), 403
    attempt = ExamAttempt.query.get(attempt_id)
    if not attempt or attempt.exam.created_by_id != current_user_id():
        return jsonify({"error": "Attempt not found."}), 404

    db.session.delete(attempt)
    db.session.commit()
    
    return jsonify({"message": "Attempt deleted successfully. The student may now start fresh."})
