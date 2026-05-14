from datetime import datetime
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt

from extensions import db
from models import Exam, SavedExam, ExamAttempt
from utils import current_user_id


student_bp = Blueprint("student", __name__)


def _student_only():
    return get_jwt().get("role") == "student"


@student_bp.route("/saved-exams", methods=["GET", "POST", "DELETE"])
@jwt_required()
def saved_exams():
    if not _student_only():
        return jsonify({"error": "Students only."}), 403

    uid = current_user_id()
    if request.method == "GET":
        # Get saved exams for this user
        saved_rows = SavedExam.query.filter_by(user_id=uid).all()
        exam_ids = [r.exam_id for r in saved_rows]
        
        if not exam_ids:
            return jsonify({"items": []})
            
        # Join with Exam and check for attempts
        # We want to return exams that haven't been completed/submitted yet
        # Filter logic: 
        # 1. Exam must be in saved list
        # 2. Student hasn't submitted an attempt for it
        
        # Subquery for submitted attempts
        submitted_attempts = db.session.query(ExamAttempt.exam_id).filter(
            ExamAttempt.user_id == uid,
            ExamAttempt.submitted_at.isnot(None)
        ).subquery()
        
        # Final query: Exams in saved list, not submitted, and NOT YET ENDED
        # (This includes both upcoming and currently active exams)
        now = datetime.utcnow()
        all_exams = Exam.query.filter(
            Exam.id.in_(exam_ids),
            ~Exam.id.in_(submitted_attempts)
        ).all()
        
        # Filter in Python to handle the effective_end_at logic reliably
        exams = [e for e in all_exams if now <= e.effective_end_at()]
        # Sort by start_at
        exams.sort(key=lambda x: x.start_at)
        
        # Map back to a consistent structure (simulating the SavedExam row but filtered)
        # We can just return the exam dicts directly or wrapped
        return jsonify({"items": [{"id": e.id, "exam_id": e.id, "exam": e.to_dict()} for e in exams]})

    data = request.get_json() or {}

    if request.method == "POST":
        exam_id = data.get("exam_id")
        code = (data.get("exam_code") or "").strip().upper()
        exam = None
        if exam_id:
            exam = Exam.query.get(int(exam_id))
        elif code:
            exam = Exam.query.filter_by(exam_code=code).first()
        if not exam:
            return jsonify({"error": "Exam not found."}), 404

        existing = SavedExam.query.filter_by(user_id=uid, exam_id=exam.id).first()
        if existing:
            return jsonify(existing.to_dict())

        row = SavedExam(user_id=uid, exam_id=exam.id)
        db.session.add(row)
        db.session.commit()
        return jsonify(row.to_dict()), 201

    # DELETE
    saved_id = data.get("id")
    exam_id = data.get("exam_id")
    q = SavedExam.query.filter_by(user_id=uid)
    if saved_id:
        q = q.filter_by(id=int(saved_id))
    elif exam_id:
        q = q.filter_by(exam_id=int(exam_id))
    else:
        return jsonify({"error": "id or exam_id required."}), 400
    row = q.first()
    if not row:
        return jsonify({"error": "Not found."}), 404
    db.session.delete(row)
    db.session.commit()
    return jsonify({"message": "Deleted."})

