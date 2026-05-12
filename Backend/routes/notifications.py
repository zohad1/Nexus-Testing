from datetime import datetime
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from dependencies import get_db, get_current_user
from models.user import User

router = APIRouter()


def _time_ago(dt) -> str:
    if not dt:
        return "just now"
    now  = datetime.utcnow()
    diff = now - dt
    secs = int(diff.total_seconds())
    if secs < 60:    return "just now"
    if secs < 3600:  return f"{secs // 60}m ago"
    if secs < 86400: return f"{secs // 3600}h ago"
    return f"{secs // 86400}d ago"


@router.get("/")
def get_notifications(
    limit:        int  = Query(20, ge=1, le=50),
    unread_only:  bool = Query(False),
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    from services.notification_service import get_user_notifications
    notifs = get_user_notifications(
        db=db, user_id=current_user.id,
        limit=limit, unread_only=unread_only,
    )
    return {
        "notifications": [{
            "id":         n.id,
            "title":      n.title,
            "message":    n.message,
            "type":       n.type,
            "coin":       n.coin,
            "severity":   n.severity,
            "action_url": n.action_url,
            "is_read":    n.is_read,
            "created_at": n.created_at.isoformat() if n.created_at else None,
            "time_ago":   _time_ago(n.created_at),
        } for n in notifs],
        "unread_count": sum(1 for n in notifs if not n.is_read),
    }


@router.get("/count")
def get_unread_count(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    from services.notification_service import get_unread_count
    count = get_unread_count(db, current_user.id)
    return {"unread_count": count}


@router.post("/mark-read")
def mark_read(
    notif_id:     int  = None,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    from services.notification_service import mark_as_read
    count = mark_as_read(db, current_user.id, notif_id)
    return {"marked_read": count}


@router.delete("/{notif_id}")
def delete_notification(
    notif_id:     int,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    from models.notification import Notification
    notif = db.query(Notification).filter(
        Notification.id      == notif_id,
        Notification.user_id == current_user.id,
    ).first()
    if notif:
        db.delete(notif)
        db.commit()
    return {"deleted": True}
