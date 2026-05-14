"""
One-time script: patch unlocked attempts that are missing personal_deadline
because they were unlocked before the new backend code was hot-loaded.
"""
from app import create_app
from extensions import db
from sqlalchemy import text
from datetime import datetime, timedelta

app = create_app()
with app.app_context():
    with db.engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT ea.id, ea.exam_id, ea.warning_count, e.duration_minutes
            FROM exam_attempts ea
            JOIN exams e ON e.id = ea.exam_id
            WHERE ea.is_locked = 0
              AND ea.submitted_at IS NULL
              AND ea.personal_deadline IS NULL
              AND ea.lock_reason LIKE 'Unlocked by lecturer%'
        """)).fetchall()

        if not rows:
            print("No attempts need patching.")
        else:
            now = datetime.utcnow()
            for r in rows:
                r = dict(r._mapping)
                grace = r["duration_minutes"] or 60
                deadline = now + timedelta(minutes=grace)
                conn.execute(text("""
                    UPDATE exam_attempts
                    SET personal_deadline = :dl,
                        unlocked_at = :ua
                    WHERE id = :id
                """), {"dl": deadline.isoformat(), "ua": now.isoformat(), "id": r["id"]})
                print(f"Patched attempt {r['id']} (exam {r['exam_id']}) -> deadline {deadline.isoformat()} (+{grace} min)")
            conn.commit()
            print("Done.")
