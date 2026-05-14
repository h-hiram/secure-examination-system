from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, get_jwt_identity, get_jwt, jwt_required
from models import User
from extensions import db

import re

auth_bp = Blueprint("auth", __name__)


def validate_password(password):
    """
    Validate password complexity:
    - At least 8 characters
    - At least one uppercase letter
    - At least one lowercase letter
    - At least one number
    - At least one special character
    """
    if len(password) < 8:
        return False, "Password must be at least 8 characters long."
    if not re.search(r"[A-Z]", password):
        return False, "Password must contain at least one uppercase letter."
    if not re.search(r"[a-z]", password):
        return False, "Password must contain at least one lowercase letter."
    if not re.search(r"\d", password):
        return False, "Password must contain at least one number."
    if not re.search(r"[!@#$%^&*(),.?\":{}|<>]", password):
        return False, "Password must contain at least one special character."
    return True, ""


@auth_bp.route("/signup", methods=["POST"])
def signup():
    data = request.get_json() or {}
    role = (data.get("role") or "").strip().lower()
    if role not in ("student", "examination administrator", "exam_admin"):
        return jsonify({"error": "Invalid role. Choose Student or Examination Administrator."}), 400
    if role == "examination administrator":
        role = "exam_admin"

    email = (data.get("email") or data.get("username") or "").strip()
    if not email:
        return jsonify({"error": "Email is required."}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email already registered."}), 400

    password = data.get("password")
    if not password:
        return jsonify({"error": "Password is required."}), 400
    
    is_valid, msg = validate_password(password)
    if not is_valid:
        return jsonify({"error": msg}), 400

    full_name = (data.get("full_name") or "").strip()
    if not full_name:
        return jsonify({"error": "Full name is required."}), 400

    registration_number = (data.get("registration_number") or "").strip() if role == "student" else None
    if role == "student" and not registration_number:
        return jsonify({"error": "Registration number is required for students."}), 400

    user = User(
        email=email,
        full_name=full_name,
        role=role,
        registration_number=registration_number,
    )
    user.set_password(password)
    db.session.add(user)
    db.session.commit()
    token = create_access_token(identity=str(user.id), additional_claims={"role": user.role})
    return jsonify({"message": "Account created.", "token": token, "user": user.to_dict()})


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    email = (data.get("email") or data.get("username") or "").strip()
    password = data.get("password")
    if not email or not password:
        return jsonify({"error": "Email and password required."}), 400
    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return jsonify({"error": "Invalid email or password."}), 401
    if not user.is_active:
        return jsonify({"error": "Account is disabled.", "subtext": "Contact administrator if you believe this is an error."}), 403
    token = create_access_token(identity=str(user.id), additional_claims={"role": user.role})
    return jsonify({"token": token, "user": user.to_dict()})


@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def me():
    uid = get_jwt_identity()
    try:
        uid = int(uid) if uid is not None else None
    except (TypeError, ValueError):
        uid = None
    user = User.query.get(uid) if uid is not None else None
    if not user:
        return jsonify({"error": "User not found."}), 404
    if not user.is_active:
        return jsonify({"error": "Account disabled.", "subtext": "Contact administrator if you believe this is an error."}), 403
    return jsonify(user.to_dict())


@auth_bp.route("/profile", methods=["GET", "PUT"])
@jwt_required()
def profile():
    uid = get_jwt_identity()
    try:
        uid = int(uid) if uid is not None else None
    except (TypeError, ValueError):
        uid = None
    user = User.query.get(uid) if uid is not None else None
    if not user or not user.is_active:
        return jsonify({"error": "User not found."}), 404
    if request.method == "GET":
        return jsonify(user.to_dict())
    data = request.get_json() or {}
    if "full_name" in data and data["full_name"]:
        user.full_name = data["full_name"].strip()
    if "email" in data and data["email"]:
        new_email = data["email"].strip()
        if User.query.filter(User.email == new_email, User.id != user.id).first():
            return jsonify({"error": "Email already in use."}), 400
        user.email = new_email
    if "password" in data and data["password"]:
        is_valid, msg = validate_password(data["password"])
        if not is_valid:
            return jsonify({"error": msg}), 400
        user.set_password(data["password"])
    if "registration_number" in data and user.role == "student":
        user.registration_number = (data["registration_number"] or "").strip()
    db.session.commit()
    return jsonify(user.to_dict())
