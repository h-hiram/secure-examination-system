from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from models import User
from extensions import db

users_bp = Blueprint("users", __name__)


def is_system_admin():
    claims = get_jwt()
    return claims.get("role") == "system_admin"


@users_bp.route("", methods=["GET"])
@jwt_required()
def list_users():
    if not is_system_admin():
        return jsonify({"error": "System admin only."}), 403
    users = User.query.order_by(User.created_at.desc()).all()
    return jsonify([u.to_dict() for u in users])


@users_bp.route("", methods=["POST"])
@jwt_required()
def create_user():
    if not is_system_admin():
        return jsonify({"error": "System admin only."}), 403
    data = request.get_json() or {}
    role = (data.get("role") or "student").strip().lower()
    if role not in ("student", "exam_admin", "system_admin"):
        return jsonify({"error": "Invalid role."}), 400
    email = (data.get("email") or "").strip()
    if not email:
        return jsonify({"error": "Email required."}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email already exists."}), 400
    full_name = (data.get("full_name") or "").strip()
    if not full_name:
        return jsonify({"error": "Full name required."}), 400
    password = data.get("password") or "ChangeMe123"
    reg_no = (data.get("registration_number") or "").strip() if role == "student" else None
    if role == "student" and not reg_no:
        return jsonify({"error": "Registration number required for students."}), 400
    user = User(email=email, full_name=full_name, role=role, registration_number=reg_no)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()
    return jsonify(user.to_dict()), 201


@users_bp.route("/<int:uid>", methods=["GET", "PUT", "DELETE"])
@jwt_required()
def user_detail(uid):
    if not is_system_admin():
        return jsonify({"error": "System admin only."}), 403
    user = User.query.get(uid)
    if not user:
        return jsonify({"error": "User not found."}), 404
    if request.method == "GET":
        return jsonify(user.to_dict())
    if request.method == "DELETE":
        db.session.delete(user)
        db.session.commit()
        return jsonify({"message": "User deleted successfully."})
    data = request.get_json() or {}
    if "full_name" in data:
        user.full_name = (data["full_name"] or user.full_name).strip()
    if "email" in data:
        new_email = (data["email"] or "").strip()
        if new_email and User.query.filter(User.email == new_email, User.id != user.id).first():
            return jsonify({"error": "Email already in use."}), 400
        if new_email:
            user.email = new_email
    if "role" in data and data["role"] in ("student", "exam_admin"):
        user.role = data["role"]
    if "registration_number" in data and user.role == "student":
        user.registration_number = (data["registration_number"] or "").strip()
    if "is_active" in data:
        user.is_active = bool(data["is_active"])
    if "password" in data and data["password"]:
        from routes.auth import validate_password
        is_valid, msg = validate_password(data["password"])
        if not is_valid:
            return jsonify({"error": msg}), 400
        user.set_password(data["password"])
    db.session.commit()
    return jsonify(user.to_dict())
