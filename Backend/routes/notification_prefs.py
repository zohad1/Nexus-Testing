"""
NEXUS Notification Preferences Routes
GET  /notification-prefs/preferences  — returns nested prefs object
PATCH /notification-prefs/preferences — updates flat field list
POST  /notification-prefs/test-email  — sends test notification email
"""
import logging
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel

from dependencies import get_db, get_current_user
from models.user import User

router = APIRouter()
logger = logging.getLogger("nexus.notification_prefs")

PREF_FIELDS = [
    "notif_inapp_critical", "notif_inapp_high", "notif_inapp_sentiment",
    "notif_inapp_forecast", "notif_inapp_portfolio", "notif_inapp_weekly",
    "notif_email_critical", "notif_email_high", "notif_email_sentiment",
    "notif_email_forecast", "notif_email_portfolio", "notif_email_weekly",
    "notif_sms_critical", "notif_sms_high", "notif_sms_sentiment",
    "notif_sms_forecast", "notif_sms_portfolio", "notif_sms_weekly",
    "quiet_hours_enabled", "quiet_hours_start", "quiet_hours_end",
    "quiet_hours_timezone", "min_severity_inapp", "min_severity_email", "min_severity_sms",
]


class PrefsUpdate(BaseModel):
    notif_inapp_critical:  Optional[bool] = None
    notif_inapp_high:      Optional[bool] = None
    notif_inapp_sentiment: Optional[bool] = None
    notif_inapp_forecast:  Optional[bool] = None
    notif_inapp_portfolio: Optional[bool] = None
    notif_inapp_weekly:    Optional[bool] = None
    notif_email_critical:  Optional[bool] = None
    notif_email_high:      Optional[bool] = None
    notif_email_sentiment: Optional[bool] = None
    notif_email_forecast:  Optional[bool] = None
    notif_email_portfolio: Optional[bool] = None
    notif_email_weekly:    Optional[bool] = None
    notif_sms_critical:    Optional[bool] = None
    notif_sms_high:        Optional[bool] = None
    notif_sms_sentiment:   Optional[bool] = None
    notif_sms_forecast:    Optional[bool] = None
    notif_sms_portfolio:   Optional[bool] = None
    notif_sms_weekly:      Optional[bool] = None
    quiet_hours_enabled:   Optional[bool] = None
    quiet_hours_start:     Optional[str]  = None
    quiet_hours_end:       Optional[str]  = None
    quiet_hours_timezone:  Optional[str]  = None
    min_severity_inapp:    Optional[str]  = None
    min_severity_email:    Optional[str]  = None
    min_severity_sms:      Optional[str]  = None


def _build_prefs_response(user: User) -> dict:
    def g(field, default):
        return getattr(user, field, default)

    return {
        "inapp": {
            "critical":  g("notif_inapp_critical",  True),
            "high":      g("notif_inapp_high",       True),
            "sentiment": g("notif_inapp_sentiment",  True),
            "forecast":  g("notif_inapp_forecast",   True),
            "portfolio": g("notif_inapp_portfolio",  True),
            "weekly":    g("notif_inapp_weekly",     True),
        },
        "email": {
            "critical":  g("notif_email_critical",  True),
            "high":      g("notif_email_high",       True),
            "sentiment": g("notif_email_sentiment",  False),
            "forecast":  g("notif_email_forecast",   False),
            "portfolio": g("notif_email_portfolio",  False),
            "weekly":    g("notif_email_weekly",     False),
        },
        "sms": {
            "critical":  g("notif_sms_critical",  False),
            "high":      g("notif_sms_high",       False),
            "sentiment": g("notif_sms_sentiment",  False),
            "forecast":  g("notif_sms_forecast",   False),
            "portfolio": g("notif_sms_portfolio",  False),
            "weekly":    g("notif_sms_weekly",     False),
        },
        "quiet_hours": {
            "enabled":  g("quiet_hours_enabled",  False),
            "start":    g("quiet_hours_start",    "22:00") or "22:00",
            "end":      g("quiet_hours_end",      "08:00") or "08:00",
            "timezone": g("quiet_hours_timezone", "UTC")   or "UTC",
        },
        "min_severity": {
            "inapp": g("min_severity_inapp", "all")      or "all",
            "email": g("min_severity_email", "high")     or "high",
            "sms":   g("min_severity_sms",   "critical") or "critical",
        },
    }


@router.get("/preferences")
def get_preferences(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    try:
        db.refresh(current_user)
    except Exception:
        pass
    return _build_prefs_response(current_user)


@router.patch("/preferences")
def update_preferences(
    body:         PrefsUpdate,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    updates = body.model_dump(exclude_none=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided.")

    for field, value in updates.items():
        if field in PREF_FIELDS:
            setattr(current_user, field, value)

    try:
        db.commit()
        db.refresh(current_user)
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to save preferences.")

    logger.info(f"Notification prefs updated for user {current_user.id}: {list(updates.keys())}")
    return {"status": "saved", "preferences": _build_prefs_response(current_user)}


@router.post("/test-email")
def send_test_email(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    from services.email_service import send_nexus_email
    from datetime import datetime

    sent = send_nexus_email(
        to_email   = current_user.email,
        subject    = "NEXUS: Test Notification Email",
        title      = "Test Notification",
        subtitle   = "This is a test email from your NEXUS notification settings.",
        info_rows  = [
            ("Recipient",  current_user.email),
            ("Sent at",    datetime.utcnow().strftime("%B %d, %Y at %H:%M UTC")),
            ("Status",     "Delivered"),
        ],
        badge_text  = "TEST",
        badge_color = "badge-black",
        body_text   = (
            "Your email notifications are working correctly. "
            "You will receive alerts based on your notification preferences."
        ),
        action_url   = "http://localhost:5173/app/settings/notifications",
        action_label = "Manage Notifications",
    )

    if not sent:
        raise HTTPException(status_code=500, detail="Failed to send test email. Check your email configuration.")

    return {"status": "sent", "message": f"Test email sent to {current_user.email}"}
