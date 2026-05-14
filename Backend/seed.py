"""
Seed script: creates System Admin (only via this script), one Exam Admin, one Student, and one sample exam.
Run from backend directory: python seed.py
"""
import sys
from datetime import datetime, timedelta
from app import create_app
from extensions import db
from models import User, Exam, Question, QuestionOption
from utils import generate_exam_code

app = create_app()


def ensure_unique_code():
    for _ in range(10):
        code = generate_exam_code()
        if not Exam.query.filter_by(exam_code=code).first():
            return code
    return f"EXAM-{datetime.utcnow().strftime('%H%M%S')}"


def run():
    with app.app_context():
        if User.query.filter_by(role="system_admin").first():
            print("System admin already exists. Skipping seed.")
            return

        print("Seeding database...")
        sys_admin = User(
            email="admin@exam.local",
            full_name="System Administrator",
            role="system_admin",
        )
        sys_admin.set_password("Admin@123")
        db.session.add(sys_admin)
        db.session.flush()

        exam_admin = User(
            email="lecturer@exam.local",
            full_name="Dr. Jane Examiner",
            role="exam_admin",
        )
        exam_admin.set_password("Lecturer@123")
        db.session.add(exam_admin)
        db.session.flush()

        student = User(
            email="student@exam.local",
            full_name="John Student",
            role="student",
            registration_number="REG/2024/001",
        )
        student.set_password("Student@123")
        db.session.add(student)
        db.session.flush()

        exam = Exam(
            exam_code=ensure_unique_code(),
            title="Introduction to Computer Science",
            unit_code="CS101",
            created_by_id=exam_admin.id,
            start_at=datetime.utcnow() + timedelta(minutes=5),
            duration_minutes=60,
        )
        db.session.add(exam)
        db.session.flush()

        # Questions
        q1 = Question(
            exam_id=exam.id,
            question_type="single_mcq",
            text="What does CPU stand for?",
            marks=2.0,
            sort_order=1,
        )
        db.session.add(q1)
        db.session.flush()
        for i, text in enumerate(["Central Processing Unit", "Computer Power Unit", "Core Program Utility", "Central Peripheral Unit"]):
            db.session.add(QuestionOption(question_id=q1.id, option_text=text, is_correct=(i == 0), sort_order=i))

        q2 = Question(
            exam_id=exam.id,
            question_type="multiple_mcq",
            text="Select all prime numbers.",
            marks=3.0,
            sort_order=2,
        )
        db.session.add(q2)
        db.session.flush()
        for i, (text, correct) in enumerate([("2", True), ("3", True), ("4", False), ("5", True)]):
            db.session.add(QuestionOption(question_id=q2.id, option_text=text, is_correct=correct, sort_order=i))

        q3 = Question(
            exam_id=exam.id,
            question_type="short_answer",
            text="What is the capital of France?",
            marks=2.0,
            sort_order=3,
        )
        db.session.add(q3)

        q4 = Question(
            exam_id=exam.id,
            question_type="essay",
            text="Explain why integrity monitoring in exams matters.",
            marks=5.0,
            sort_order=4,
        )
        db.session.add(q4)

        db.session.commit()
        print("Seed completed successfully.")
        print("  System Admin: admin@exam.local / Admin@123")
        print("  Exam Admin:   lecturer@exam.local / Lecturer@123")
        print("  Student:      student@exam.local / Student@123")
        print(f"  Sample exam code: {exam.exam_code}")


if __name__ == "__main__":
    run()
    sys.exit(0)
