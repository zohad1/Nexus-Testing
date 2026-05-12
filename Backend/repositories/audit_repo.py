from sqlalchemy.orm import Session
from sqlalchemy import desc
from models.audit import AuditLog
from datetime import datetime
from typing import Optional


def create_log(
    db: Session,
    action: str,
    user_id: Optional[int] = None,
    user_email: Optional[str] = None,
    details: Optional[str] = None,
    ip_address: Optional[str] = None,
    status: str = "success"
) -> AuditLog:
    """Create a manual audit log entry."""
    log = AuditLog(
        user_id=user_id,
        user_email=user_email,
        action=action[:100],
        details=details,
        ip_address=ip_address,
        status=status,
        created_at=datetime.utcnow(),
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return log


def get_logs(
    db: Session,
    user_id: Optional[int] = None,
    action: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = 50,
    offset: int = 0
) -> list:
    """Get audit logs with optional filters."""
    query = db.query(AuditLog)

    if user_id:
        query = query.filter(AuditLog.user_id == user_id)
    if action:
        query = query.filter(AuditLog.action.contains(action))
    if status:
        query = query.filter(AuditLog.status == status)

    return query.order_by(desc(AuditLog.created_at)).offset(offset).limit(limit).all()


def count_logs(
    db: Session,
    user_id: Optional[int] = None,
    status: Optional[str] = None
) -> int:
    """Count audit logs with optional filters."""
    query = db.query(AuditLog)
    if user_id:
        query = query.filter(AuditLog.user_id == user_id)
    if status:
        query = query.filter(AuditLog.status == status)
    return query.count()


def get_today_stats(db: Session) -> dict:
    """Get audit statistics for today."""
    from sqlalchemy import func
    today = datetime.utcnow().date()

    total = db.query(AuditLog).filter(
        func.date(AuditLog.created_at) == today
    ).count()

    failed = db.query(AuditLog).filter(
        func.date(AuditLog.created_at) == today,
        AuditLog.status == "failed"
    ).count()

    return {
        "total_today": total,
        "failed_today": failed,
        "success_today": total - failed,
    }
