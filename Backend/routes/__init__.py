from .auth import auth_bp
from .users import users_bp
from .exams import exams_bp
from .attempts import attempts_bp
from .monitoring import monitoring_bp
from .export import export_bp
from .system import system_bp
from .student import student_bp

__all__ = [
    "auth_bp",
    "users_bp",
    "exams_bp",
    "attempts_bp",
    "monitoring_bp",
    "export_bp",
    "system_bp",
    "student_bp",
]