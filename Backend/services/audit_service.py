import json
from sqlalchemy.orm import Session
from repositories.audit_repo import (
    create_log, get_logs, count_logs, get_today_stats
)
from typing import Optional, Union


def log_action(
    db: Session,
    action: str,
    user_id: Optional[int] = None,
    user_email: Optional[str] = None,
    details: Optional[Union[str, dict]] = None,
    ip_address: Optional[str] = None,
    status: str = "success"
):
    """
    Log a user or system action to the audit trail.

    Usage:
        log_action(db, "ALERT_ACKNOWLEDGED", user_id=3, details="Alert #12 for BTC")
        log_action(db, "PRICE_FETCH", details="10 coins updated")
        log_action(db, "LOGIN_FAILED", user_email="x@y.com", status="failed")
    """
    if isinstance(details, dict):
        details = json.dumps(details)
    return create_log(
        db=db,
        action=action,
        user_id=user_id,
        user_email=user_email,
        details=details,
        ip_address=ip_address,
        status=status,
    )


def get_audit_trail(
    db: Session,
    user_id: Optional[int] = None,
    action_filter: Optional[str] = None,
    status_filter: Optional[str] = None,
    page: int = 1,
    page_size: int = 20
) -> dict:
    """
    Get paginated audit trail with optional filters.
    Returns total count + paginated results.
    """
    offset = (page - 1) * page_size

    logs = get_logs(db, user_id, action_filter, status_filter, page_size, offset)
    total = count_logs(db, user_id, status_filter)

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": (total + page_size - 1) // page_size,
        "logs": [
            {
                "id": l.id,
                "user_id": l.user_id,
                "user_email": l.user_email,
                "action": l.action,
                "details": l.details,
                "ip_address": l.ip_address,
                "status": l.status,
                "created_at": l.created_at.isoformat() if l.created_at else None,
            }
            for l in logs
        ],
    }


def get_dashboard_stats(db: Session) -> dict:
    """Get audit statistics for admin dashboard."""
    return get_today_stats(db)
