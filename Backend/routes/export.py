from io import BytesIO
from datetime import datetime
from flask import Blueprint, send_file, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from models import Exam, ExamAttempt
from utils import current_user_id

export_bp = Blueprint("export", __name__)


def _can_export(exam):
    uid = current_user_id()
    role = get_jwt().get("role")
    if role == "system_admin":
        return True
    return role == "exam_admin" and (exam.created_by_id == uid or True)  # Allowing any exam_admin for now, or could check for permissions


from sqlalchemy.orm import joinedload

@export_bp.route("/exam/<int:exam_id>/excel", methods=["GET"])
@jwt_required()
def export_excel(exam_id):
    exam = Exam.query.get(exam_id)
    if not exam:
        return jsonify({"error": "Exam not found."}), 404
    if not _can_export(exam):
        return jsonify({"error": "Access denied."}), 403
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font, Alignment
    except ImportError:
        return jsonify({"error": "openpyxl not installed."}), 500
    wb = Workbook()
    ws = wb.active
    ws.title = "Results"
    headers = ["Full Name", "Registration Number", "Score (%)", "Submission Time", "Status", "Warnings Count"]
    for col, h in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=h)
        cell.font = Font(bold=True)
    attempts = ExamAttempt.query.options(joinedload(ExamAttempt.user))\
        .filter_by(exam_id=exam_id)\
        .order_by(ExamAttempt.started_at).all()
    for row, a in enumerate(attempts, 2):
        total = (a.total_marks_manual if a.total_marks_manual is not None else a.total_marks_auto) or 0
        pct = round((total / (a.max_marks or 1)) * 100, 2) if a.max_marks else ""
        status = "Locked" if a.is_locked else ("Submitted" if a.submitted_at else "Pending")
        ws.cell(row=row, column=1, value=a.user.full_name if a.user else "")
        ws.cell(row=row, column=2, value=a.user.registration_number if a.user else "")
        ws.cell(row=row, column=3, value=pct)
        ws.cell(row=row, column=4, value=a.submitted_at.strftime("%Y-%m-%d %H:%M") if a.submitted_at else "")
        ws.cell(row=row, column=5, value=status)
        ws.cell(row=row, column=6, value=a.warning_count or 0)
    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    return send_file(
        buf,
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        as_attachment=True,
        download_name=f"exam_{exam.exam_code}_results.xlsx",
    )


@export_bp.route("/exam/<int:exam_id>/pdf", methods=["GET"])
@jwt_required()
def export_pdf(exam_id):
    exam = Exam.query.get(exam_id)
    if not exam:
        return jsonify({"error": "Exam not found."}), 404
    if not _can_export(exam):
        return jsonify({"error": "Access denied."}), 403
    try:
        from reportlab.lib.pagesizes import A4
        from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, PageBreak
        from reportlab.lib import colors
        from reportlab.lib.styles import getSampleStyleSheet
    except ImportError:
        return jsonify({"error": "reportlab not installed."}), 500
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4)
    styles = getSampleStyleSheet()
    story = []
    story.append(Paragraph(f"Exam: {exam.title}", styles["Title"]))
    story.append(Paragraph(f"Unit: {exam.unit_code} | Code: {exam.exam_code}", styles["Normal"]))
    story.append(Spacer(1, 20))
    data = [["Full Name", "Reg. No", "Score (%)", "Submission Time", "Status", "Warnings"]]
    attempts = ExamAttempt.query.options(joinedload(ExamAttempt.user))\
        .filter_by(exam_id=exam_id)\
        .order_by(ExamAttempt.started_at).all()
    for a in attempts:
        total = (a.total_marks_manual if a.total_marks_manual is not None else a.total_marks_auto) or 0
        pct = round((total / (a.max_marks or 1)) * 100, 2) if a.max_marks else "-"
        status = "Locked" if a.is_locked else ("Submitted" if a.submitted_at else "Pending")
        data.append([
            a.user.full_name if a.user else "",
            a.user.registration_number if a.user else "",
            str(pct),
            a.submitted_at.strftime("%Y-%m-%d %H:%M") if a.submitted_at else "-",
            status,
            str(a.warning_count or 0),
        ])
    t = Table(data)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.grey),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.whitesmoke),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 10),
        ("BOTTOMPADDING", (0, 0), (-1, 0), 8),
        ("BACKGROUND", (0, 1), (-1, -1), colors.beige),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.black),
    ]))
    story.append(t)
    doc.build(story)
    buf.seek(0)
    return send_file(
        buf,
        mimetype="application/pdf",
        as_attachment=True,
        download_name=f"exam_{exam.exam_code}_results.pdf",
    )
