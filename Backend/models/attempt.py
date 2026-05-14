from datetime import datetime, timedelta
from sqlalchemy import UniqueConstraint, Index
from extensions import db


class ExamAttempt(db.Model):
    __tablename__ = "exam_attempts"
    __table_args__ = (
        UniqueConstraint("exam_id", "user_id", name="uq_exam_attempt_one_per_user"),
        Index("ix_exam_attempts_exam_id", "exam_id"),
        Index("ix_exam_attempts_user_id", "user_id"),
        Index("ix_exam_attempts_started_at", "started_at"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    exam_id = db.Column(db.Integer, db.ForeignKey("exams.id", ondelete="CASCADE"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    started_at = db.Column(db.DateTime, nullable=False)
    submitted_at = db.Column(db.DateTime, nullable=True)
    is_locked = db.Column(db.Boolean, default=False)
    lock_reason = db.Column(db.String(255), nullable=True)
    warning_count = db.Column(db.Integer, default=0)
    total_marks_auto = db.Column(db.Float, nullable=True)
    total_marks_manual = db.Column(db.Float, nullable=True)
    max_marks = db.Column(db.Float, nullable=True)
    # Personal window granted when lecturer unlocks a student after exam ends
    unlocked_at = db.Column(db.DateTime, nullable=True)
    personal_deadline = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = db.relationship("User", backref=db.backref("exam_attempts", lazy="dynamic"))
    answers = db.relationship("Answer", backref="attempt", lazy="dynamic", cascade="all, delete-orphan")
    monitoring_events = db.relationship("MonitoringEvent", backref="attempt", lazy="dynamic", cascade="all, delete-orphan")

    def results_visible_at(self):
        """Results visible after RESULTS_RELEASE_DELAY_MINUTES from submit or when published."""
        if not self.submitted_at:
            return None
        from flask import current_app
        from settings import get_int
        delay = get_int("RESULTS_RELEASE_DELAY_MINUTES", getattr(current_app.config, "RESULTS_RELEASE_DELAY_MINUTES", 10))
        return self.submitted_at + timedelta(minutes=delay)

    def can_see_results(self, exam):
        if exam.results_published:
            return True
        # Use COUNT to avoid N+1 from lazy dynamic relationship
        from sqlalchemy import func
        from models.exam import Question
        subjective_count = db.session.query(func.count(Question.id)).filter(
            Question.exam_id == exam.id,
            Question.question_type.in_(["short_answer", "essay"])
        ).scalar() or 0
        if subjective_count == 0:
            visible_at = self.results_visible_at()
            return visible_at and datetime.utcnow() >= visible_at
        return False

    def _iso_utc(self, dt):
        if dt is None:
            return None
        s = dt.isoformat()
        return s + "Z" if dt.tzinfo is None and "Z" not in s and "+" not in s[-7:] else s

    def to_dict(self, include_answers=False, include_events=False):
        exam = self.exam
        d = {
            "id": self.id,
            "exam_id": self.exam_id,
            "user_id": self.user_id,
            "user_full_name": self.user.full_name if self.user else None,
            "user_registration_number": self.user.registration_number if self.user else None,
            "started_at": self._iso_utc(self.started_at),
            "submitted_at": self._iso_utc(self.submitted_at),
            "is_locked": self.is_locked,
            "lock_reason": self.lock_reason,
            "warning_count": self.warning_count,
            "total_marks_auto": self.total_marks_auto,
            "total_marks_manual": self.total_marks_manual,
            "max_marks": self.max_marks,
            "unlocked_at": self._iso_utc(self.unlocked_at),
            "personal_deadline": self._iso_utc(self.personal_deadline),
            "created_at": self._iso_utc(self.created_at),
        }
        if include_answers:
            # P3.5: hide is_correct if the exam is still active (not submitted/results visible)
            results_visible = self.can_see_results(exam) if exam else False
            def _answer_dict(a):
                d = a.to_dict()
                if not results_visible and not self.submitted_at:
                    d["is_correct"] = None
                    d["marks_awarded"] = None
                return d
            d["answers"] = [_answer_dict(a) for a in self.answers]
        if include_events:
            d["monitoring_events"] = [e.to_dict() for e in self.monitoring_events.order_by(MonitoringEvent.created_at)]
        d["results_visible"] = self.can_see_results(exam) if exam else False
        return d


class Answer(db.Model):
    __tablename__ = "answers"
    __table_args__ = (
        UniqueConstraint("attempt_id", "question_id", name="uq_answer_one_per_question"),
        Index("ix_answers_attempt_id", "attempt_id"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    attempt_id = db.Column(db.Integer, db.ForeignKey("exam_attempts.id", ondelete="CASCADE"), nullable=False)
    question_id = db.Column(db.Integer, db.ForeignKey("questions.id", ondelete="RESTRICT"), nullable=False)

    value_text = db.Column(db.Text, nullable=True)
    value_option_ids = db.Column(db.Text, nullable=True)
    marks_awarded = db.Column(db.Float, nullable=True)
    feedback = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    synced_at = db.Column(db.DateTime, nullable=True)

    question = db.relationship("Question", backref=db.backref("answers", lazy="dynamic"))

    def to_dict(self):
        # Determine if correct for MCQs if marks_awarded is not set
        is_correct = None
        if self.marks_awarded is not None:
            is_correct = self.marks_awarded > 0
        
        return {
            "id": self.id,
            "attempt_id": self.attempt_id,
            "question_id": self.question_id,
            "value_text": self.value_text,
            "value_option_ids": self.value_option_ids,
            "marks_awarded": self.marks_awarded,
            "is_correct": is_correct,
            "feedback": self.feedback,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class MonitoringEvent(db.Model):
    __tablename__ = "monitoring_events"
    __table_args__ = (
        Index("ix_monitoring_events_attempt_created", "attempt_id", "created_at"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    attempt_id = db.Column(db.Integer, db.ForeignKey("exam_attempts.id", ondelete="CASCADE"), nullable=False)
    event_type = db.Column(db.String(120), nullable=False)
    details = db.Column(db.Text, nullable=True)
    confidence = db.Column(db.Float, nullable=True)
    server_timestamp = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    client_timestamp = db.Column(db.String(50), nullable=True)
    event_id = db.Column(db.String(120), nullable=True, index=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "attempt_id": self.attempt_id,
            "event_type": self.event_type,
            "details": self.details,
            "confidence": self.confidence,
            "server_timestamp": self.server_timestamp.isoformat() if self.server_timestamp else None,
            "client_timestamp": self.client_timestamp,
            "event_id": self.event_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
