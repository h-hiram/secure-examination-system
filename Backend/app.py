import os
from flask import Flask
from flask_cors import CORS
from config import Config
from extensions import db, jwt


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)
    # More robust CORS configuration
    CORS(app, resources={
        r"/api/*": {
            "origins": ["http://localhost:3000", "http://127.0.0.1:3000"],
            "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
            "allow_headers": ["Content-Type", "Authorization"]
        }
    }, supports_credentials=True)

    @app.errorhandler(500)
    def handle_500(e):
        from flask import jsonify
        import traceback
        error_info = str(e)
        if app.debug:
            error_info = traceback.format_exc()
        response = jsonify({"error": "Internal Server Error", "message": error_info})
        response.status_code = 500
        # Ensure CORS headers are present even on 500 errors
        response.headers.add('Access-Control-Allow-Origin', 'http://localhost:3000')
        response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
        response.headers.add('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
        response.headers.add('Access-Control-Allow-Credentials', 'true')
        return response

    db.init_app(app)
    jwt.init_app(app)

    with app.app_context():
        from models import User, Exam, Question, QuestionOption, ExamAttempt, Answer, MonitoringEvent, SystemSetting, SavedExam
        db.create_all()

    from routes import auth_bp, users_bp, exams_bp, attempts_bp, monitoring_bp, export_bp, system_bp, student_bp
    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(users_bp, url_prefix="/api/users")
    app.register_blueprint(exams_bp, url_prefix="/api/exams")
    app.register_blueprint(attempts_bp, url_prefix="/api/attempts")
    app.register_blueprint(monitoring_bp, url_prefix="/api/monitoring")
    app.register_blueprint(export_bp, url_prefix="/api/export")
    app.register_blueprint(system_bp, url_prefix="/api/system")
    app.register_blueprint(student_bp, url_prefix="/api/student")

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
