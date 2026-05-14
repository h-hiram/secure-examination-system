import random
import string
from flask_jwt_extended import get_jwt_identity


def current_user_id():
    """Return JWT identity as int (for DB comparisons). Call only inside jwt_required() routes."""
    raw = get_jwt_identity()
    if raw is None:
        return None
    try:
        return int(raw)
    except (TypeError, ValueError):
        return None


def generate_exam_code():
    """Short, human-friendly, hard-to-guess code e.g. EXAM-A1B2C3"""
    prefix = "EXAM"
    chars = string.ascii_uppercase + string.digits
    suffix = "".join(random.choices(chars, k=6))
    return f"{prefix}-{suffix}"
