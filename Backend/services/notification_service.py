"""
NEXUS Notification Service
Creates and manages per-user notifications.
Called by AI models, scheduler, and auth events.
"""
import logging
from datetime import datetime, timedelta
from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import desc

from models.notification import Notification
from models.user import User

logger = logging.getLogger("nexus.notifications")


def create_notification(
    db:         Session,
    user_id:    int,
    title:      str,
    message:    str,
    notif_type: str = "info",
    coin:       Optional[str] = None,
    severity:   Optional[str] = None,
    action_url: Optional[str] = None,
    send_email: bool = False,
) -> Notification:
    notif = Notification(
        user_id    = user_id,
        title      = title,
        message    = message,
        type       = notif_type,
        coin       = coin,
        severity   = severity,
        action_url = action_url,
        is_read    = False,
        is_emailed = False,
        created_at = datetime.utcnow(),
    )
    db.add(notif)
    try:
        db.commit()
        db.refresh(notif)
        logger.info(f"Notification created for user {user_id}: {title}")
        if send_email:
            _send_notification_email(db, notif, user_id)
    except Exception as e:
        db.rollback()
        logger.error(f"Failed to create notification: {e}")
        raise
    return notif


def create_notification_all_users(
    db:         Session,
    title:      str,
    message:    str,
    notif_type: str = "system",
    action_url: Optional[str] = None,
) -> int:
    users = db.query(User).filter(User.is_active == True).all()
    count = 0
    for user in users:
        try:
            create_notification(
                db=db, user_id=user.id, title=title,
                message=message, notif_type=notif_type, action_url=action_url,
            )
            count += 1
        except Exception:
            pass
    logger.info(f"System notification sent to {count} users")
    return count


def create_anomaly_notification(
    db:       Session,
    user_id:  int,
    coin:     str,
    severity: str,
    score:    float,
    details:  str,
):
    severity_emoji = {
        "critical": "🚨", "high": "⚠️", "medium": "📊", "low": "ℹ️",
    }.get(severity.lower(), "⚠️")

    title   = f"{severity_emoji} {coin} {severity.capitalize()} Anomaly Detected"
    message = details or f"Anomaly score {score:.2f} detected. Check Risk Monitor."

    return create_notification(
        db=db, user_id=user_id, title=title, message=message,
        notif_type="anomaly", coin=coin, severity=severity,
        action_url="/app/anomaly",
        send_email=severity in ["critical", "high"],
    )


def create_signal_notification(
    db:        Session,
    user_id:   int,
    coin:      str,
    direction: str,
    strength:  str,
    score:     float,
):
    if strength != "STRONG":
        return None

    emoji   = "🟢" if direction == "BULLISH" else "🔴"
    title   = f"{emoji} {coin} STRONG {direction} Signal"
    message = (
        f"AI Signals fusion engine detected a STRONG {direction} signal "
        f"for {coin} with confidence score {score:.0f}/100. "
        f"Check AI Signals for full breakdown."
    )
    return create_notification(
        db=db, user_id=user_id, title=title, message=message,
        notif_type="signal", coin=coin, severity="high",
        action_url="/app/signals",
    )


def create_sentiment_notification(
    db:        Session,
    user_id:   int,
    coin:      str,
    sentiment: str,
    score:     float,
):
    if abs(score) < 0.5:
        return None

    emoji   = "📈" if score > 0 else "📉"
    label   = "Bullish" if score > 0 else "Bearish"
    title   = f"{emoji} {coin} Sentiment Turned {label}"
    message = (
        f"FinBERT + LSTM ensemble detected {label.lower()} sentiment "
        f"for {coin}. Score: {score:+.2f}. "
        f"Check Sentiment Engine for news analysis."
    )
    return create_notification(
        db=db, user_id=user_id, title=title, message=message,
        notif_type="sentiment", coin=coin, severity="medium",
        action_url="/app/sentiment",
    )


def create_forecast_notification(
    db:         Session,
    user_id:    int,
    coin:       str,
    direction:  str,
    change_pct: float,
    confidence: float,
):
    emoji   = "📈" if change_pct > 0 else "📉"
    title   = f"{emoji} {coin} 14-Day Forecast Updated"
    message = (
        f"Prophet model predicts {change_pct:+.1f}% change for {coin} "
        f"over 14 days with {confidence:.0f}% confidence. "
        f"View detailed forecast chart."
    )
    return create_notification(
        db=db, user_id=user_id, title=title, message=message,
        notif_type="forecast", coin=coin, severity="low",
        action_url="/app/forecast",
    )


def create_login_notification(
    db:         Session,
    user_id:    int,
    email:      str,
    method:     str = "email",
    ip_address: str = None,
):
    method_label = "Google OAuth" if method == "google" else "Email / Password"
    now          = datetime.utcnow().strftime("%B %d, %Y at %H:%M UTC")

    title   = "New Login to Your Account"
    message = (
        f"Your NEXUS account was signed into via {method_label} on {now}."
        + (f" IP: {ip_address}" if ip_address else "")
        + " If this was not you, change your password immediately."
    )
    notif = create_notification(
        db=db, user_id=user_id, title=title, message=message,
        notif_type="login", severity="low",
        action_url="/app/settings/security",
        send_email=False,
    )

    # Send professional login email
    try:
        user = db.query(User).filter(User.id == user_id).first()
        if user:
            from services.email_service import send_nexus_email
            info_rows = [
                ("Sign-in method", method_label),
                ("Date & time",    now),
            ]
            if ip_address:
                info_rows.append(("IP address", ip_address))

            send_nexus_email(
                to_email     = user.email,
                subject      = "NEXUS: New sign-in to your account",
                title        = "New Sign-In Detected",
                subtitle     = "A successful login was recorded on your account.",
                info_rows    = info_rows,
                badge_text   = "SECURITY NOTICE",
                badge_color  = "badge-black",
                body_text    = "If this was you, no action is needed. If you did not sign in, change your password immediately and enable 2FA.",
                alert_box    = {
                    "type":  "warning",
                    "title": "Not you?",
                    "body":  "Go to Settings → Security to change your password or contact nexusaiofficial0@gmail.com.",
                },
                action_url   = "http://localhost:5173/app/settings/security",
                action_label = "Review Security Settings",
            )
    except Exception as e:
        logger.warning(f"Login notification email failed for user {user_id}: {e}")

    return notif


def create_trade_notification(
    db:         Session,
    user_id:    int,
    symbol:     str,
    side:       str,
    order_type: str,
    quantity:   float,
    price:      Optional[float],
    order_id:   int,
    status:     str,
):
    emoji     = "🟢" if side == "BUY" else "🔴"
    price_str = f"${price:,.2f}" if price else "market price"
    title     = f"{emoji} {side} {symbol} Order Placed"
    message   = (
        f"Your {order_type.lower()} {side.lower()} order for {quantity} {symbol} "
        f"at {price_str} was submitted to Binance Testnet. "
        f"Order #{order_id} — Status: {status}."
    )
    notif = create_notification(
        db=db, user_id=user_id, title=title, message=message,
        notif_type="trade", coin=symbol, severity="medium",
        action_url="/app/trading",
        send_email=False,  # We send the richer trade-specific email below
    )
    # Send rich trade email
    try:
        user = db.query(User).filter(User.id == user_id).first()
        if user:
            from services.email_service import send_trade_email
            send_trade_email(
                to_email   = user.email,
                full_name  = user.full_name or user.email,
                symbol     = symbol,
                side       = side,
                order_type = order_type,
                quantity   = quantity,
                price      = price,
                order_id   = order_id,
                status     = status,
            )
    except Exception as e:
        logger.warning(f"Trade email failed for user {user_id}: {e}")
    return notif


def create_payment_notification(
    db:      Session,
    user_id: int,
    action:  str,
    plan:    str,
):
    if action == "upgraded":
        title   = f"🎉 Upgraded to {plan.capitalize()} Plan"
        message = (
            f"Your NEXUS account has been upgraded to {plan.capitalize()}. "
            f"All features are now unlocked. Welcome to the next level!"
        )
    else:
        title   = "📋 Subscription Cancelled"
        message = (
            f"Your {plan.capitalize()} subscription has been cancelled. "
            f"Your account is now on the free Analyst plan. "
            f"You can resubscribe anytime."
        )
    return create_notification(
        db=db, user_id=user_id, title=title, message=message,
        notif_type="payment", severity="medium",
        action_url="/app/settings/plan",
        send_email=True,
    )


def _is_quiet_hours(user: User) -> bool:
    """Returns True if current UTC time falls within the user's quiet hours window."""
    try:
        if not getattr(user, "quiet_hours_enabled", False):
            return False
        start_str = getattr(user, "quiet_hours_start", "22:00") or "22:00"
        end_str   = getattr(user, "quiet_hours_end",   "08:00") or "08:00"
        now_min   = datetime.utcnow().hour * 60 + datetime.utcnow().minute
        sh, sm    = (int(x) for x in start_str.split(":"))
        eh, em    = (int(x) for x in end_str.split(":"))
        start_min = sh * 60 + sm
        end_min   = eh * 60 + em
        if start_min <= end_min:
            return start_min <= now_min < end_min
        else:
            return now_min >= start_min or now_min < end_min
    except Exception:
        return False


def _send_notification_email(db: Session, notif: Notification, user_id: int):
    try:
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            return

        # Skip during quiet hours (critical severity always goes through)
        if _is_quiet_hours(user) and notif.severity != "critical":
            logger.info(f"Skipping notification email — quiet hours active for user {user_id}")
            return

        from services.email_service import send_nexus_email
        from config import settings as cfg
        import re

        frontend    = getattr(cfg, "FRONTEND_URL", "http://localhost:5173")
        action      = notif.action_url or "/dashboard"
        clean_title = re.sub(r'[^\x00-\x7F]+', '', notif.title).strip()

        severity_badge = {
            "critical": ("CRITICAL", "badge-red"),
            "high":     ("HIGH",     "badge-red"),
            "medium":   ("MEDIUM",   "badge-amber"),
            "low":      ("LOW",      "badge-black"),
        }.get(notif.severity or "low", ("NOTIFICATION", "badge-black"))

        info_rows = []
        if notif.coin:
            info_rows.append(("Asset", notif.coin))
        if notif.severity:
            info_rows.append(("Severity", notif.severity.upper()))
        info_rows.append(("Time", datetime.utcnow().strftime("%B %d, %Y at %H:%M UTC")))

        sent = send_nexus_email(
            to_email     = user.email,
            subject      = f"NEXUS: {clean_title}",
            title        = clean_title,
            info_rows    = info_rows if info_rows else None,
            badge_text   = severity_badge[0],
            badge_color  = severity_badge[1],
            body_text    = notif.message,
            action_url   = f"{frontend}{action}",
            action_label = "View in NEXUS",
        )
        if sent:
            notif.is_emailed = True
            db.commit()
    except Exception as e:
        logger.warning(f"Notification email failed: {e}")


def get_user_notifications(
    db:          Session,
    user_id:     int,
    limit:       int  = 20,
    unread_only: bool = False,
) -> list:
    query = db.query(Notification).filter(Notification.user_id == user_id)
    if unread_only:
        query = query.filter(Notification.is_read == False)
    return query.order_by(desc(Notification.created_at)).limit(limit).all()


def get_unread_count(db: Session, user_id: int) -> int:
    return db.query(Notification).filter(
        Notification.user_id == user_id,
        Notification.is_read == False,
    ).count()


def mark_as_read(db: Session, user_id: int, notif_id: int = None) -> int:
    query = db.query(Notification).filter(
        Notification.user_id == user_id,
        Notification.is_read == False,
    )
    if notif_id:
        query = query.filter(Notification.id == notif_id)

    count = query.count()
    query.update({"is_read": True, "read_at": datetime.utcnow()})
    db.commit()
    return count


def delete_old_notifications(db: Session, days: int = 30):
    cutoff  = datetime.utcnow() - timedelta(days=days)
    deleted = db.query(Notification).filter(
        Notification.created_at < cutoff,
        Notification.is_read    == True,
    ).delete()
    db.commit()
    logger.info(f"Deleted {deleted} old notifications")
    return deleted
