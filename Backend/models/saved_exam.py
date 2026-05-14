from datetime import datetime

from sqlalchemy import UniqueConstraint, Index

from extensions import db


class SavedExam(db.Model):
    __tablename__ = "saved_exams"
    __table_args__ = (
        UniqueConstraint("user_id", "exam_id", name="uq_saved_exam_user_exam"),
        Index("ix_saved_exams_user_id", "user_id"),
        Index("ix_saved_exams_exam_id", "exam_id"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    exam_id = db.Column(db.Integer, db.ForeignKey("exams.id", ondelete="CASCADE"), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    user = db.relationship("User", backref=db.backref("saved_exams", lazy="dynamic"))
    exam = db.relationship("Exam", backref=db.backref("saved_by", lazy="dynamic"))

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "exam_id": self.exam_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "exam": self.exam.to_dict() if self.exam else None,
        }

