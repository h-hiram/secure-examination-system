from datetime import datetime, timedelta
from extensions import db


class Exam(db.Model):
    __tablename__ = "exams"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    exam_code = db.Column(db.String(32), unique=True, nullable=False, index=True)
    title = db.Column(db.String(255), nullable=False)
    unit_code = db.Column(db.String(50), nullable=False)
    created_by_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    start_at = db.Column(db.DateTime, nullable=False)
    duration_minutes = db.Column(db.Integer, nullable=False)
    end_at = db.Column(db.DateTime, nullable=True)
    results_published = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    created_by = db.relationship("User", backref=db.backref("exams_created", lazy="dynamic"))
    questions = db.relationship("Question", backref="exam", lazy="dynamic", order_by="Question.sort_order")
    attempts = db.relationship("ExamAttempt", backref="exam", lazy="dynamic")

    def effective_end_at(self):
        if self.end_at:
            return self.end_at
        return self.start_at + timedelta(minutes=self.duration_minutes)

    def status(self):
        now = datetime.utcnow()
        if now < self.start_at:
            return "not_started"
        if now > self.effective_end_at():
            return "ended"
        return "active"

    def to_dict(self, include_stats=False):
        def iso(dt):
            if not dt:
                return None
            s = dt.isoformat()
            if "Z" not in s and "+" not in s:
                s += "Z"
            return s

        d = {
            "id": self.id,
            "exam_code": self.exam_code,
            "title": self.title,
            "unit_code": self.unit_code,
            "created_by_id": self.created_by_id,
            "created_by_name": self.created_by.full_name if self.created_by else None,
            "start_at": iso(self.start_at),
            "duration_minutes": self.duration_minutes,
            "end_at": iso(self.end_at),
            "effective_end_at": iso(self.effective_end_at()),
            "results_published": self.results_published,
            "status": self.status(),
            "created_at": iso(self.created_at),
        }
        
        if include_stats:
            from models.attempt import ExamAttempt
            from sqlalchemy import func
            # Single query for both counts to avoid 2 extra round-trips per exam
            row = db.session.query(
                func.count(ExamAttempt.id).label("total"),
                func.sum(
                    db.case(
                        (ExamAttempt.submitted_at.isnot(None) & ExamAttempt.total_marks_manual.is_(None), 1),
                        else_=0
                    )
                ).label("pending")
            ).filter(ExamAttempt.exam_id == self.id).one()
            d["total_attempts_count"] = row.total or 0
            d["pending_grading_count"] = int(row.pending or 0)
            
        return d


class Question(db.Model):
    __tablename__ = "questions"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    exam_id = db.Column(db.Integer, db.ForeignKey("exams.id", ondelete="CASCADE"), nullable=False)
    question_type = db.Column(db.String(50), nullable=False)
    text = db.Column(db.Text, nullable=False)
    marks = db.Column(db.Float, nullable=False, default=1.0)
    sort_order = db.Column(db.Integer, default=0)

    options = db.relationship("QuestionOption", backref="question", lazy="dynamic", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "exam_id": self.exam_id,
            "question_type": self.question_type,
            "text": self.text,
            "marks": self.marks,
            "sort_order": self.sort_order,
            "options": [o.to_dict() for o in self.options],
        }


class QuestionOption(db.Model):
    __tablename__ = "question_options"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    question_id = db.Column(db.Integer, db.ForeignKey("questions.id", ondelete="CASCADE"), nullable=False)
    option_text = db.Column(db.Text, nullable=False)
    is_correct = db.Column(db.Boolean, default=False)
    sort_order = db.Column(db.Integer, default=0)

    def to_dict(self):
        return {
            "id": self.id,
            "question_id": self.question_id,
            "option_text": self.option_text,
            "is_correct": self.is_correct,
            "sort_order": self.sort_order,
        }
