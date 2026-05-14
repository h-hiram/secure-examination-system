import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-key")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "jwt-secret-key")

    _db_url = os.getenv("DATABASE_URL", "mysql+pymysql://root:password@localhost:3306/exam_system")
    if _db_url.startswith("mysql"):
        if "?" not in _db_url:
            _db_url += "?charset=utf8mb4"
        elif "charset=" not in _db_url:
            _db_url += "&charset=utf8mb4"
    SQLALCHEMY_DATABASE_URI = _db_url
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_ACCESS_TOKEN_EXPIRES = 86400
    JWT_TOKEN_LOCATION = ["headers"] # Secure: Only allow headers
    WARNING_THRESHOLD = int(os.getenv("WARNING_THRESHOLD", "5"))
    RESULTS_RELEASE_DELAY_MINUTES = int(os.getenv("RESULTS_RELEASE_DELAY_MINUTES", "10"))
