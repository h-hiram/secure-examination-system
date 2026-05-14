from __future__ import annotations

from typing import Optional

from extensions import db
from models import SystemSetting


def get_setting(key: str) -> Optional[str]:
    row = SystemSetting.query.get(key)
    return row.value if row else None


def set_setting(key: str, value: Optional[str]) -> None:
    row = SystemSetting.query.get(key)
    if not row:
        row = SystemSetting(key=key)
        db.session.add(row)
    row.value = value


def get_int(key: str, default: int) -> int:
    v = get_setting(key)
    if v is None:
        return default
    try:
        return int(v)
    except Exception:
        return default


def get_warning_threshold() -> int:
    """Shared helper — read the active warning threshold from DB (env fallback)."""
    from flask import current_app
    return get_int("WARNING_THRESHOLD", getattr(current_app.config, "WARNING_THRESHOLD", 5))

