import json
import random
from datetime import datetime, timedelta
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from models import User, Exam, Question, QuestionOption, ExamAttempt
from extensions import db
from utils import generate_exam_code, current_user_id

exams_bp = Blueprint("exams", __name__)


def is_exam_admin():
    return get_jwt().get("role") == "exam_admin"


def is_student():
    return get_jwt().get("role") == "student"


def get_my_exam(exam_id, must_own=True, allow_student_read=False):
    exam = Exam.query.get(exam_id)
    if not exam:
        return None, 404
    uid = current_user_id()
    role = get_jwt().get("role")
    if role == "system_admin":
        return exam, None
    if role == "exam_admin":
        if not must_own or exam.created_by_id == uid:
            return exam, None
    if role == "student":
        if allow_student_read or ExamAttempt.query.filter_by(exam_id=exam_id, user_id=uid).first():
            return exam, None
    return None, 403


@exams_bp.route("/stats", methods=["GET"])
@jwt_required()
def get_lecturer_stats():
    """Summary stats for the logged-in lecturer."""
    role = get_jwt().get("role")
    if role != "exam_admin":
        return jsonify({"error": f"Unauthorized. Role is {role}"}), 403
    
    uid = current_user_id()
    if uid is None:
        return jsonify({"error": "User identity not found"}), 401

    total_exams = Exam.query.filter_by(created_by_id=uid).count()
    
    now = datetime.utcnow()
    # Find potentially active exams (started and not necessarily ended)
    potential_active = Exam.query.filter(
        Exam.created_by_id == uid,
        Exam.start_at <= now
    ).all()
    
    active_exams = 0
    for e in potential_active:
        if e.status() == "active":
            active_exams += 1
            
    # Pending grading: exams that have subjective questions and submitted attempts not fully marked
    # Actually, the user just wants to know how many attempts need review.
    pending_grading = ExamAttempt.query.join(Exam).filter(
        Exam.created_by_id == uid,
        ExamAttempt.submitted_at.isnot(None),
        ExamAttempt.total_marks_manual.is_(None)
    ).count()

    return jsonify({
        "total_exams": total_exams,
        "active_exams": active_exams,
        "pending_grading": pending_grading
    })


@exams_bp.route("/by-code/<code>", methods=["GET"])
@jwt_required()
def get_by_code(code):
    """Any logged-in user can fetch exam details by code (for preview/join)."""
    code = (code or "").strip().upper()
    exam = Exam.query.filter_by(exam_code=code).first()
    if not exam:
        return jsonify({"error": "Exam not found."}), 404
    return jsonify(exam.to_dict())


@exams_bp.route("", methods=["GET"])
@jwt_required()
def list_exams():
    uid = current_user_id()
    role = get_jwt().get("role")
    
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)
    
    if role == "system_admin":
        query = Exam.query.order_by(Exam.start_at.desc())
    elif role == "exam_admin":
        query = Exam.query.filter_by(created_by_id=uid).order_by(Exam.start_at.desc())
    elif role == "student":
        # For students, we show exams they have attempts for
        query = Exam.query.join(ExamAttempt).filter(ExamAttempt.user_id == uid).order_by(Exam.start_at.desc())
    else:
        return jsonify({"error": "Not allowed."}), 403
        
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)
    
    return jsonify({
        "items": [e.to_dict(include_stats=(role == "exam_admin")) for e in pagination.items],
        "total": pagination.total,
        "pages": pagination.pages,
        "current_page": pagination.page
    })


@exams_bp.route("", methods=["POST"])
@jwt_required()
def create_exam():
    if not is_exam_admin():
        return jsonify({"error": "Exam admin only."}), 403
    data = request.get_json() or {}
    title = (data.get("title") or data.get("exam_name") or "").strip()
    if not title:
        return jsonify({"error": "Exam title required."}), 400
    unit_code = (data.get("unit_code") or "").strip()
    if not unit_code:
        return jsonify({"error": "Unit code required."}), 400
    start_at_s = data.get("start_at")
    if not start_at_s:
        return jsonify({"error": "Start date/time required."}), 400
    try:
        start_at = datetime.fromisoformat(start_at_s.replace("Z", "+00:00"))
    except Exception:
        return jsonify({"error": "Invalid start_at format."}), 400
    duration = int(data.get("duration_minutes") or 60)
    end_at = None
    if data.get("end_at"):
        try:
            end_at = datetime.fromisoformat(data.get("end_at").replace("Z", "+00:00"))
        except Exception:
            pass
    exam = Exam(
        exam_code=generate_exam_code(),
        title=title,
        unit_code=unit_code,
        created_by_id=current_user_id(),
        start_at=start_at,
        duration_minutes=duration,
        end_at=end_at,
    )
    db.session.add(exam)
    db.session.commit()
    return jsonify(exam.to_dict()), 201


@exams_bp.route("/<int:exam_id>", methods=["GET", "PUT"])
@jwt_required()
def exam_detail(exam_id):
    exam, err = get_my_exam(exam_id, allow_student_read=(request.method == "GET"))
    if err:
        return jsonify({"error": "Not found or access denied."}), err
    if request.method == "GET":
        role = get_jwt().get("role")
        out = exam.to_dict(include_stats=(role in ("exam_admin", "system_admin")))
        out["questions"] = [q.to_dict() for q in exam.questions]
        return jsonify(out)

    if request.method == "PUT" and (not is_exam_admin() or exam.created_by_id != current_user_id()):
        return jsonify({"error": "Only the exam owner can update."}), 403
    data = request.get_json() or {}
    if "title" in data:
        exam.title = (data["title"] or exam.title).strip()
    if "unit_code" in data:
        exam.unit_code = (data["unit_code"] or exam.unit_code).strip()
    if "start_at" in data:
        try:
            exam.start_at = datetime.fromisoformat(data["start_at"].replace("Z", "+00:00"))
        except Exception:
            pass
    if "duration_minutes" in data:
        exam.duration_minutes = int(data["duration_minutes"])
    if "end_at" in data:
        try:
            exam.end_at = datetime.fromisoformat(data["end_at"].replace("Z", "+00:00")) if data["end_at"] else None
        except Exception:
            pass
    if "results_published" in data:
        exam.results_published = bool(data["results_published"])
    db.session.commit()
    return jsonify(exam.to_dict())


@exams_bp.route("/<int:exam_id>/extend", methods=["POST"])
@jwt_required()
def extend_exam(exam_id):
    """Globally extends the exam duration by X minutes."""
    if not is_exam_admin():
        return jsonify({"error": "Exam admin only."}), 403
    exam, err = get_my_exam(exam_id)
    if err:
        return jsonify({"error": "Not found or access denied."}), err
    
    data = request.get_json() or {}
    minutes = int(data.get("minutes", 0))
    if minutes <= 0:
        return jsonify({"error": "Must provide a positive number of minutes."}), 400
        
    exam.duration_minutes += minutes
    db.session.commit()
    return jsonify({
        "message": f"Exam duration extended globally by {minutes} minutes.",
        "exam": exam.to_dict()
    })


@exams_bp.route("/<int:exam_id>/bulk-unlock", methods=["POST"])
@jwt_required()
def bulk_unlock(exam_id):
    """Unlocks all currently locked attempts for this exam with a shared grace period."""
    if not is_exam_admin():
        return jsonify({"error": "Exam admin only."}), 403
    exam, err = get_my_exam(exam_id)
    if err:
        return jsonify({"error": "Not found or access denied."}), err
        
    data = request.get_json() or {}
    grace_minutes = int(data.get("grace_minutes", 60))
    reason = (data.get("reason") or "Bulk unlocked by administrator.").strip()
    
    from models.attempt import ExamAttempt
    locked_attempts = ExamAttempt.query.filter_by(
        exam_id=exam.id, is_locked=True
    ).all()
    
    if not locked_attempts:
        return jsonify({"message": "No locked attempts found."})
        
    now = datetime.utcnow()
    personal_deadline = now + timedelta(minutes=grace_minutes)
    
    count = 0
    for a in locked_attempts:
        a.is_locked = False
        a.warning_count = 0
        a.submitted_at = None
        a.total_marks_auto = None
        a.total_marks_manual = None
        a.lock_reason = f"Bulk Unlocked: {reason}"
        a.unlocked_at = now
        a.personal_deadline = personal_deadline
        count += 1
        
    db.session.commit()
    return jsonify({"message": f"Successfully unlocked {count} students. They have {grace_minutes} minutes to finish."})


@exams_bp.route("/<int:exam_id>/bulk-submit", methods=["POST"])
@jwt_required()
def bulk_submit(exam_id):
    """Forcefully submits all attempts that are past their deadline and not yet submitted."""
    if not is_exam_admin():
        return jsonify({"error": "Exam admin only."}), 403
    exam, err = get_my_exam(exam_id)
    if err:
        return jsonify({"error": "Not found or access denied."}), err
        
    from models.attempt import ExamAttempt
    from routes.attempts import _compute_auto_marks
    
    # Unsubmitted attempts
    unsubmitted = ExamAttempt.query.filter_by(exam_id=exam.id, submitted_at=None).all()
    now = datetime.utcnow()
    exam_live = exam.status() == "active"
    
    count = 0
    for a in unsubmitted:
        # Check if the student's personal window or global window is over
        # If they have a personal_deadline, check if it's past
        # If they don't, check if the exam is no longer active
        expired = False
        if a.personal_deadline:
            if now > a.personal_deadline:
                expired = True
        elif not exam_live:
            expired = True
            
        # Also submit locked attempts if exam is not live
        if a.is_locked and not exam_live:
            expired = True
            
        if expired:
            a.submitted_at = now
            _compute_auto_marks(a)
            count += 1
            
    if count > 0:
        db.session.commit()
        
    return jsonify({"message": f"Successfully auto-submitted {count} expired attempts."})


@exams_bp.route("/<int:exam_id>/questions", methods=["GET", "POST"])
@jwt_required()
def exam_questions(exam_id):
    exam, err = get_my_exam(exam_id)
    if err:
        return jsonify({"error": "Not found or access denied."}), err
    if request.method == "GET":
        qs = list(exam.questions)
        return jsonify([q.to_dict() for q in qs])
    data = request.get_json() or {}
    qtype = (data.get("question_type") or "").strip()
    if qtype not in ("single_mcq", "multiple_mcq", "short_answer", "essay"):
        return jsonify({"error": "Invalid question_type."}), 400
    text = (data.get("text") or "").strip()
    if not text:
        return jsonify({"error": "Question text required."}), 400
    marks = float(data.get("marks") or 1)
    sort_order = int(data.get("sort_order") or 0)
    q = Question(exam_id=exam_id, question_type=qtype, text=text, marks=marks, sort_order=sort_order)
    db.session.add(q)
    db.session.flush()
    options = data.get("options") or []
    if qtype in ("single_mcq", "multiple_mcq") and options:
        for i, opt in enumerate(options):
            o = QuestionOption(
                question_id=q.id,
                option_text=(opt.get("option_text") or opt.get("text") or "").strip(),
                is_correct=bool(opt.get("is_correct")),
                sort_order=i,
            )
            db.session.add(o)
    db.session.commit()
    return jsonify(q.to_dict()), 201


import openpyxl
import io

@exams_bp.route("/<int:exam_id>/questions/import-excel", methods=["POST"])
@jwt_required()
def import_questions_excel(exam_id):
    exam, err = get_my_exam(exam_id)
    if err:
        return jsonify({"error": "Not found or access denied."}), err
    
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded."}), 400
        
    file = request.files["file"]
    if not file.filename.endswith((".xlsx", ".xls")):
        return jsonify({"error": "Invalid file format. Please upload an Excel file."}), 400
        
    try:
        wb = openpyxl.load_workbook(io.BytesIO(file.read()))
        sheet = wb.active
        
        added_count = 0
        # Skip header row
        for row in sheet.iter_rows(min_row=2, values_only=True):
            if not row or not any(row):
                continue
                
            qtype = str(row[0] or "").strip().lower()
            if qtype not in ("single_mcq", "multiple_mcq", "short_answer", "essay"):
                continue
            
            text = str(row[1] or "").strip()
            if not text:
                continue
                
            try:
                marks = float(row[2] or 1)
            except:
                marks = 1.0
                
            q = Question(exam_id=exam_id, question_type=qtype, text=text, marks=marks, sort_order=added_count)
            db.session.add(q)
            db.session.flush()
            
            # Process options for MCQs
            # Options start from col 3 (D), index 3. Format: [Text, IsCorrect, Text, IsCorrect, ...]
            if qtype in ("single_mcq", "multiple_mcq"):
                for i in range(3, len(row), 2):
                    if i + 1 >= len(row): break
                    opt_text = str(row[i] or "").strip()
                    if not opt_text: continue
                    is_correct = str(row[i+1] or "").strip().upper() in ("Y", "YES", "TRUE", "1")
                    
                    o = QuestionOption(
                        question_id=q.id,
                        option_text=opt_text,
                        is_correct=is_correct,
                        sort_order=(i-3)//2
                    )
                    db.session.add(o)
            
            added_count += 1
            
        db.session.commit()
        return jsonify({"message": f"Successfully imported {added_count} questions.", "count": added_count}), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"Import failed: {str(e)}"}), 500


@exams_bp.route("/<int:exam_id>/questions/bulk", methods=["POST"])
@jwt_required()
def bulk_add_questions(exam_id):
    exam, err = get_my_exam(exam_id)
    if err:
        return jsonify({"error": "Not found or access denied."}), err
    
    data = request.get_json() or []
    if not isinstance(data, list):
        return jsonify({"error": "Expected a list of questions."}), 400
        
    added_count = 0
    for item in data:
        qtype = (item.get("question_type") or "").strip()
        if qtype not in ("single_mcq", "multiple_mcq", "short_answer", "essay"):
            continue
        text = (item.get("text") or "").strip()
        if not text:
            continue
        marks = float(item.get("marks") or 1)
        sort_order = int(item.get("sort_order") or added_count)
        
        q = Question(exam_id=exam_id, question_type=qtype, text=text, marks=marks, sort_order=sort_order)
        db.session.add(q)
        db.session.flush()
        
        options = item.get("options") or []
        if qtype in ("single_mcq", "multiple_mcq") and options:
            for i, opt in enumerate(options):
                o = QuestionOption(
                    question_id=q.id,
                    option_text=(opt.get("option_text") or opt.get("text") or "").strip(),
                    is_correct=bool(opt.get("is_correct")),
                    sort_order=i,
                )
                db.session.add(o)
        added_count += 1
        
    db.session.commit()
    return jsonify({"message": f"Successfully added {added_count} questions.", "count": added_count}), 201


@exams_bp.route("/<int:exam_id>/questions/<int:qid>", methods=["PUT", "DELETE"])
@jwt_required()
def question_detail(exam_id, qid):
    exam, err = get_my_exam(exam_id)
    if err:
        return jsonify({"error": "Not found or access denied."}), err
    q = Question.query.filter_by(id=qid, exam_id=exam_id).first()
    if not q:
        return jsonify({"error": "Question not found."}), 404
    if request.method == "DELETE":
        db.session.delete(q)
        db.session.commit()
        return jsonify({"message": "Deleted."})
    data = request.get_json() or {}
    if "text" in data:
        q.text = (data["text"] or q.text).strip()
    if "marks" in data:
        q.marks = float(data["marks"])
    if "sort_order" in data:
        q.sort_order = int(data["sort_order"])
    if "options" in data and q.question_type in ("single_mcq", "multiple_mcq"):
        for existing in q.options:
            db.session.delete(existing)
        for i, opt in enumerate(data["options"] or []):
            o = QuestionOption(
                question_id=q.id,
                option_text=(opt.get("option_text") or opt.get("text") or "").strip(),
                is_correct=bool(opt.get("is_correct")),
                sort_order=i,
            )
            db.session.add(o)
    db.session.commit()
    return jsonify(q.to_dict())


from sqlalchemy.orm import joinedload

@exams_bp.route("/<int:exam_id>/attempts", methods=["GET"])
@jwt_required()
def list_attempts(exam_id):
    exam, err = get_my_exam(exam_id)
    if err:
        return jsonify({"error": "Not found or access denied."}), err
    
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 50, type=int)
    
    query = ExamAttempt.query.options(joinedload(ExamAttempt.user))\
        .filter_by(exam_id=exam_id)\
        .order_by(ExamAttempt.started_at.desc())
    
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)
    
    return jsonify({
        "items": [a.to_dict() for a in pagination.items],
        "total": pagination.total,
        "pages": pagination.pages,
        "current_page": pagination.page
    })


@exams_bp.route("/<int:exam_id>/publish-results", methods=["POST"])
@jwt_required()
def publish_results(exam_id):
    exam, err = get_my_exam(exam_id)
    if err:
        return jsonify({"error": "Not found or access denied."}), err
    if exam.status() != "ended":
        return jsonify({"error": "Results can only be published after the exam ends."}), 400
    exam.results_published = True
    db.session.commit()
    return jsonify(exam.to_dict())
