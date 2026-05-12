"""
NEXUS Admin Routes
All endpoints require admin role.
Used exclusively by the nexus-admin React app.
"""
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from typing import Optional
from datetime import datetime, timedelta
from pydantic import BaseModel

from dependencies import get_db, require_admin
from models.user import User
from models.price import CryptoPrice
from models.news import NewsArticle
from models.alert import AnomalyAlert
from models.audit import AuditLog
from models.portfolio import Portfolio
from models.holding import Holding
from models.report import Report

router = APIRouter()


# ══ UNIFIED STATS (period-aware) ══════════════════════════════════════════════

@router.get("/stats")
def get_stats(
    period:       str     = Query("today", pattern="^(today|7D|30D)$"),
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """
    Single endpoint for all admin dashboard data.
    period: today | 7D | 30D
    """
    now   = datetime.utcnow()
    today = now.date()
    cutoff_map = {"today": now - timedelta(days=1), "7D": now - timedelta(days=7), "30D": now - timedelta(days=30)}
    cutoff = cutoff_map[period]

    # ── Users ──────────────────────────────────────────────────────────────
    total_users    = db.query(User).count()
    active_users   = db.query(User).filter(User.is_active == True).count()
    verified_users = db.query(User).filter(User.is_verified == True).count()
    new_today      = db.query(User).filter(func.date(User.created_at) == today).count()
    new_period     = db.query(User).filter(User.created_at >= cutoff).count()

    role_rows = (
        db.query(User.role, func.count(User.id))
        .group_by(User.role)
        .all()
    )
    role_breakdown = {r: c for r, c in role_rows}

    recent_users = (
        db.query(User)
        .order_by(desc(User.created_at))
        .limit(5)
        .all()
    )
    recent_users_list = [
        {
            "id":         u.id,
            "email":      u.email,
            "full_name":  u.full_name,
            "role":       u.role,
            "is_active":  u.is_active,
            "created_at": u.created_at.isoformat() if u.created_at else None,
        }
        for u in recent_users
    ]

    # ── Prices ─────────────────────────────────────────────────────────────
    total_prices  = db.query(CryptoPrice).count()
    prices_period = db.query(CryptoPrice).filter(CryptoPrice.timestamp >= cutoff).count()
    prices_today  = db.query(CryptoPrice).filter(func.date(CryptoPrice.timestamp) == today).count()

    # Latest price per symbol (most recent record for each coin)
    from sqlalchemy import text
    latest_subq = (
        db.query(CryptoPrice.symbol, func.max(CryptoPrice.timestamp).label("max_ts"))
        .group_by(CryptoPrice.symbol)
        .subquery()
    )
    from sqlalchemy.orm import aliased
    latest_prices_q = (
        db.query(CryptoPrice)
        .join(latest_subq, (CryptoPrice.symbol == latest_subq.c.symbol) & (CryptoPrice.timestamp == latest_subq.c.max_ts))
        .order_by(CryptoPrice.symbol)
        .all()
    )
    latest_prices_list = [
        {
            "symbol":           p.symbol,
            "price":            float(p.price) if p.price is not None else None,
            "volume_24h":       float(p.volume_24h) if p.volume_24h is not None else None,
            "price_change_24h": float(p.price_change_24h) if p.price_change_24h is not None else None,
            "timestamp":        p.timestamp.isoformat() if p.timestamp else None,
        }
        for p in latest_prices_q
    ]

    # ── News ───────────────────────────────────────────────────────────────
    total_articles  = db.query(NewsArticle).count()
    processed_art   = db.query(NewsArticle).filter(NewsArticle.processed == 1).count()
    unprocessed_art = total_articles - processed_art
    news_period     = db.query(NewsArticle).filter(NewsArticle.published_at >= cutoff).count()
    pct_done        = round((processed_art / total_articles * 100) if total_articles else 0, 1)

    # ── Anomaly Alerts ──────────────────────────────────────────────────────
    total_alerts   = db.query(AnomalyAlert).count()
    active_alerts  = db.query(AnomalyAlert).filter(AnomalyAlert.acknowledged == False).count()
    alerts_period  = db.query(AnomalyAlert).filter(AnomalyAlert.created_at >= cutoff).count()
    sev_rows = (
        db.query(AnomalyAlert.severity, func.count(AnomalyAlert.id))
        .group_by(AnomalyAlert.severity)
        .all()
    )
    severity_breakdown = {s or "unknown": c for s, c in sev_rows}

    # ── Portfolio / Holdings ────────────────────────────────────────────────
    total_portfolios = db.query(Portfolio).count()
    total_holdings   = db.query(Holding).count()

    # ── Audit / Activity ────────────────────────────────────────────────────
    audit_today  = db.query(AuditLog).filter(func.date(AuditLog.created_at) == today).count()
    failed_today = db.query(AuditLog).filter(
        func.date(AuditLog.created_at) == today,
        AuditLog.status == "failed"
    ).count()

    recent_activity = (
        db.query(AuditLog)
        .order_by(desc(AuditLog.created_at))
        .limit(20)
        .all()
    )
    activity_list = [
        {
            "id":         l.id,
            "user_id":    l.user_id,
            "user_email": getattr(l, "user_email", None),
            "action":     l.action,
            "details":    l.details,
            "status":     l.status,
            "ip_address": getattr(l, "ip_address", None),
            "created_at": l.created_at.isoformat() if l.created_at else None,
        }
        for l in recent_activity
    ]

    # ── Upgrade Requests ────────────────────────────────────────────────────
    try:
        from models.upgrade_request import UpgradeRequest
        upgrade_count = db.query(UpgradeRequest).filter(UpgradeRequest.status == "pending").count()
    except Exception:
        upgrade_count = 0

    # ── DB row totals ───────────────────────────────────────────────────────
    try:
        from models.notification import Notification
        notif_count = db.query(Notification).count()
    except Exception:
        notif_count = 0
    audit_total = db.query(AuditLog).count()
    db_total_rows = total_users + total_prices + total_articles + total_alerts + total_holdings + audit_total + notif_count

    # ── System metrics (psutil) ─────────────────────────────────────────────
    cpu_pct = mem_pct = disk_pct = 0.0
    try:
        import psutil
        cpu_pct  = psutil.cpu_percent(interval=0.1)
        mem      = psutil.virtual_memory()
        mem_pct  = mem.percent
        disk     = psutil.disk_usage('/')
        disk_pct = disk.percent
    except Exception:
        pass

    # ── Scheduler ──────────────────────────────────────────────────────────
    try:
        from data.scheduler import get_scheduler_status
        scheduler = get_scheduler_status()
    except Exception:
        scheduler = {"running": False, "jobs": []}

    # ── AI Models ──────────────────────────────────────────────────────────
    import os
    models_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "ai", "models")

    def _model_exists(fn):
        return os.path.exists(os.path.join(models_dir, fn))

    iso_coins = [s for s in ["BTC","ETH","BNB","SOL","ADA","XRP","DOGE","MATIC","AVAX","LINK"] if _model_exists(f"isolation_forest_{s}.pkl")]
    lstm_ok   = _model_exists("lstm_sentiment.pt") and _model_exists("lstm_vocab.pkl")

    models = {
        "isolation_forest": {
            "status":        "trained" if iso_coins else "not_trained",
            "trained_coins": iso_coins,
            "total_coins":   10,
        },
        "lstm_sentiment": {
            "status":             "loaded" if lstm_ok else "not_trained",
            "processed_articles": processed_art,
            "total_articles":     total_articles,
        },
        "prophet_forecast": {
            "status": "active" if total_prices > 0 else "no_data",
            "training_points": total_prices,
        },
        "pyportfolioopt": {
            "status": "active" if total_prices > 0 else "no_data",
        },
    }

    return {
        "period":    period,
        "generated_at": now.isoformat(),

        "overview": {
            "users":            total_users,
            "active_users":     active_users,
            "verified_users":   verified_users,
            "new_today":        new_today,
            "new_period":       new_period,
            "role_breakdown":   role_breakdown,
            "active_alerts":    active_alerts,
            "total_alerts":     total_alerts,
            "alerts_period":    alerts_period,
            "prices_total":     total_prices,
            "prices_period":    prices_period,
            "prices_today":     prices_today,
            "news_total":       total_articles,
            "news_processed":   processed_art,
            "news_unprocessed": unprocessed_art,
            "news_period":      news_period,
            "portfolios":       total_portfolios,
            "holdings":         total_holdings,
            "audit_today":      audit_today,
            "failed_today":     failed_today,
            "upgrade_pending":  upgrade_count,
            "db_total_rows":    db_total_rows,
        },

        "users": {
            "total":          total_users,
            "active":         active_users,
            "verified":       verified_users,
            "new_today":      new_today,
            "new_period":     new_period,
            "role_breakdown": role_breakdown,
            "recent":         recent_users_list,
        },

        "prices": {
            "total":   total_prices,
            "period":  prices_period,
            "today":   prices_today,
            "latest":  latest_prices_list,
        },

        "news": {
            "total":       total_articles,
            "processed":   processed_art,
            "unprocessed": unprocessed_art,
            "period":      news_period,
            "pct_done":    pct_done,
        },

        "alerts": {
            "total":             total_alerts,
            "active":            active_alerts,
            "period":            alerts_period,
            "severity_breakdown": severity_breakdown,
        },

        "portfolio": {
            "portfolios": total_portfolios,
            "holdings":   total_holdings,
        },

        "audit": {
            "today":  audit_today,
            "failed": failed_today,
            "total":  audit_total,
        },

        "activity": activity_list,

        "models": models,

        "system": {
            "cpu_pct":  round(cpu_pct, 1),
            "mem_pct":  round(mem_pct, 1),
            "disk_pct": round(disk_pct, 1),
        },

        "scheduler": scheduler,

        "upgrade": {
            "pending": upgrade_count,
        },
    }


# ══ ACTION ENDPOINTS ══════════════════════════════════════════════════════════

@router.post("/actions/fetch-prices")
def action_fetch_prices(
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Manually trigger price fetch job."""
    try:
        from data.fetch_prices import fetch_and_store
        result = fetch_and_store()
        from services.audit_service import log_action
        log_action(db, "ADMIN_ACTION_FETCH_PRICES", user_id=current_user.id, details=str(result))
        return {"ok": True, "result": str(result)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/actions/process-news")
def action_process_news(
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Manually trigger news fetch + sentiment job."""
    try:
        from data.fetch_news import fetch_news
        result = fetch_news()
        from services.audit_service import log_action
        log_action(db, "ADMIN_ACTION_PROCESS_NEWS", user_id=current_user.id, details=str(result))
        return {"ok": True, "result": str(result)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/actions/run-anomaly")
def action_run_anomaly(
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Manually trigger anomaly detection."""
    try:
        from ai.anomaly import run_detection_all_coins
        run_detection_all_coins(db)
        from services.audit_service import log_action
        log_action(db, "ADMIN_ACTION_RUN_ANOMALY", user_id=current_user.id, details="Anomaly detection triggered")
        return {"ok": True, "result": "Anomaly detection completed"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/actions/retrain-models")
def action_retrain_models(
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Manually trigger model retraining."""
    try:
        from services.audit_service import log_action
        log_action(db, "ADMIN_ACTION_RETRAIN_MODELS", user_id=current_user.id, details="Model retrain triggered")
        try:
            from ai.custom.trainer import train_all_coins
            train_all_coins()
            return {"ok": True, "result": "Retraining started"}
        except ImportError:
            return {"ok": True, "result": "Retrain queued (trainer not yet implemented)"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ══ DASHBOARD STATS ══════════════════════════════════════════════════════════

@router.get("/dashboard-stats")
def get_dashboard_stats(
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db)
):
    """
    Main admin dashboard statistics.
    Returns counts, status, and summary metrics.
    """
    now   = datetime.utcnow()
    today = now.date()

    total_users  = db.query(User).count()
    active_users = db.query(User).filter(User.is_active == True).count()
    new_today    = db.query(User).filter(
        func.date(User.created_at) == today
    ).count()

    active_alerts = db.query(AnomalyAlert).filter(
        AnomalyAlert.acknowledged == False
    ).count()
    total_alerts  = db.query(AnomalyAlert).count()

    total_prices = db.query(CryptoPrice).count()
    prices_today = db.query(CryptoPrice).filter(
        func.date(CryptoPrice.timestamp) == today
    ).count()

    total_articles = db.query(NewsArticle).count()
    unprocessed    = db.query(NewsArticle).filter(
        NewsArticle.processed == 0
    ).count()

    audit_today  = db.query(AuditLog).filter(
        func.date(AuditLog.created_at) == today
    ).count()
    failed_today = db.query(AuditLog).filter(
        func.date(AuditLog.created_at) == today,
        AuditLog.status == "failed"
    ).count()

    total_portfolios = db.query(Portfolio).count()
    total_holdings   = db.query(Holding).count()

    try:
        from data.scheduler import get_scheduler_status
        scheduler = get_scheduler_status()
    except Exception:
        scheduler = {"running": False, "jobs": []}

    return {
        "users": {
            "total":     total_users,
            "active":    active_users,
            "new_today": new_today,
        },
        "alerts": {
            "active": active_alerts,
            "total":  total_alerts,
        },
        "prices": {
            "total": total_prices,
            "today": prices_today,
        },
        "news": {
            "total":       total_articles,
            "unprocessed": unprocessed,
            "processed":   total_articles - unprocessed,
        },
        "audit": {
            "today":  audit_today,
            "failed": failed_today,
        },
        "portfolio": {
            "portfolios": total_portfolios,
            "holdings":   total_holdings,
        },
        "scheduler":    scheduler,
        "generated_at": now.isoformat(),
    }


# ══ USER MANAGEMENT ══════════════════════════════════════════════════════════

class CreateUserRequest(BaseModel):
    email:     str
    password:  str
    full_name: str
    role:      str


@router.post("/users")
def create_user(
    body:         CreateUserRequest,
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db)
):
    """Create a new user directly from the admin panel."""
    allowed_roles = ["analyst", "trader", "portfolio_manager", "admin"]
    if body.role not in allowed_roles:
        raise HTTPException(
            status_code=400,
            detail=f"Role must be one of: {', '.join(allowed_roles)}"
        )

    existing = db.query(User).filter(func.lower(User.email) == body.email.lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    from security import hash_password
    new_user = User(
        email         = body.email.lower().strip(),
        password_hash = hash_password(body.password),
        full_name     = body.full_name.strip(),
        role          = body.role,
        is_active     = True,
        is_verified   = True,  # admin-created users are auto-verified
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    from services.audit_service import log_action
    log_action(
        db, "ADMIN_USER_CREATED",
        user_id = current_user.id,
        details = f"Created user {new_user.id} ({new_user.email}) with role {body.role}"
    )

    # Send welcome email to non-admin users
    if body.role != "admin":
        try:
            plan_map = {
                "analyst":           "Analyst",
                "trader":            "Trader",
                "portfolio_manager": "Trader",
            }
            from services.email_service import send_welcome_email
            send_welcome_email(
                to_email  = new_user.email,
                full_name = new_user.full_name or new_user.email,
                plan      = plan_map.get(body.role, "Analyst"),
            )
        except Exception as e:
            print(f"[Admin] Welcome email failed: {e}")

    return {
        "message": f"User {new_user.email} created",
        "user": {
            "id":          new_user.id,
            "email":       new_user.email,
            "full_name":   new_user.full_name,
            "role":        new_user.role,
            "is_active":   new_user.is_active,
            "is_verified": new_user.is_verified,
            "created_at":  new_user.created_at.isoformat() if new_user.created_at else None,
        },
    }


@router.get("/users")
def list_all_users(
    role:      Optional[str]  = Query(None),
    is_active: Optional[bool] = Query(None),
    search:    Optional[str]  = Query(None),
    page:      int            = Query(1, ge=1),
    page_size: int            = Query(20, ge=1, le=100),
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db)
):
    """
    Get paginated list of all users.
    Supports filtering by role, status, and search by name/email.
    """
    query = db.query(User)

    if role:
        query = query.filter(User.role == role)
    if is_active is not None:
        query = query.filter(User.is_active == is_active)
    if search:
        term  = f"%{search.lower()}%"
        query = query.filter(
            func.lower(User.email).like(term) |
            func.lower(User.full_name).like(term)
        )

    total  = query.count()
    offset = (page - 1) * page_size
    users  = query.order_by(desc(User.created_at)).offset(offset).limit(page_size).all()

    return {
        "total":       total,
        "page":        page,
        "page_size":   page_size,
        "total_pages": (total + page_size - 1) // page_size,
        "users": [
            {
                "id":          u.id,
                "email":       u.email,
                "phone":       u.phone,
                "full_name":   u.full_name,
                "role":        u.role,
                "is_active":   u.is_active,
                "is_verified": u.is_verified,
                "created_at":  u.created_at.isoformat() if u.created_at else None,
            }
            for u in users
        ],
    }


@router.get("/users/{user_id}")
def get_user_detail(
    user_id:      int,
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db)
):
    """Get full detail for a single user including their activity."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    logs = db.query(AuditLog).filter(
        AuditLog.user_id == user_id
    ).order_by(desc(AuditLog.created_at)).limit(10).all()

    portfolio = db.query(Portfolio).filter(
        Portfolio.user_id == user_id
    ).first()
    holdings_count = 0
    if portfolio:
        holdings_count = db.query(Holding).filter(
            Holding.portfolio_id == portfolio.id
        ).count()

    return {
        "user": {
            "id":          user.id,
            "email":       user.email,
            "phone":       user.phone,
            "full_name":   user.full_name,
            "role":        user.role,
            "is_active":   user.is_active,
            "is_verified": user.is_verified,
            "created_at":  user.created_at.isoformat() if user.created_at else None,
        },
        "portfolio": {
            "exists":         portfolio is not None,
            "holdings_count": holdings_count,
            "total_value":    portfolio.total_value if portfolio else 0,
        },
        "recent_audit": [
            {
                "action":     l.action,
                "status":     l.status,
                "ip_address": l.ip_address,
                "created_at": l.created_at.isoformat() if l.created_at else None,
            }
            for l in logs
        ],
    }


@router.put("/users/{user_id}/role")
def update_user_role(
    user_id:      int,
    new_role:     str,
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db)
):
    """Change a user's role. Cannot change your own role."""
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot change your own role")

    allowed = ["analyst", "trader", "portfolio_manager", "admin"]
    if new_role not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"Role must be one of: {', '.join(allowed)}"
        )

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    old_role  = user.role
    user.role = new_role
    db.commit()

    from services.audit_service import log_action
    log_action(
        db, "ADMIN_ROLE_CHANGE",
        user_id = current_user.id,
        details = f"Changed user {user_id} role: {old_role} -> {new_role}"
    )

    return {"message": f"Role updated to {new_role}", "user_id": user_id}


@router.delete("/users/{user_id}")
def delete_user(
    user_id:      int,
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db)
):
    """Permanently delete a user account and all their data."""
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    email = user.email
    # Cascade: delete portfolio + holdings
    portfolio = db.query(Portfolio).filter(Portfolio.user_id == user_id).first()
    if portfolio:
        db.query(Holding).filter(Holding.portfolio_id == portfolio.id).delete()
        db.delete(portfolio)

    # Delete upgrade requests
    from models.upgrade_request import UpgradeRequest
    db.query(UpgradeRequest).filter(UpgradeRequest.user_id == user_id).delete()

    db.delete(user)
    db.commit()

    from services.audit_service import log_action
    log_action(
        db, "ADMIN_USER_DELETED",
        user_id = current_user.id,
        details = f"Deleted user {user_id} ({email})"
    )

    return {"message": f"User {email} deleted", "user_id": user_id}


@router.put("/users/{user_id}/toggle-status")
def toggle_user_status(
    user_id:      int,
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db)
):
    """Enable or disable a user account."""
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot disable your own account")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.is_active = not user.is_active
    db.commit()

    action_taken = "enabled" if user.is_active else "disabled"

    from services.audit_service import log_action
    log_action(
        db, "ADMIN_USER_STATUS_CHANGE",
        user_id = current_user.id,
        details = f"User {user_id} account {action_taken}"
    )

    return {
        "message":   f"Account {action_taken}",
        "user_id":   user_id,
        "is_active": user.is_active,
    }


# ══ AUDIT LOGS ═══════════════════════════════════════════════════════════════

@router.get("/audit-logs/hourly")
def get_hourly_activity(
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """
    Get audit log counts grouped by hour of day (0-23).
    Uses the last 7 days of data for a representative pattern.
    """
    from sqlalchemy import text

    cutoff = datetime.utcnow() - timedelta(days=7)

    try:
        rows = db.execute(text("""
            SELECT
                CAST(strftime('%H', created_at) AS INTEGER) as hour,
                COUNT(*) as cnt
            FROM audit_logs
            WHERE created_at >= :cutoff
            GROUP BY hour
            ORDER BY hour
        """), {"cutoff": cutoff}).fetchall()

        hourly = [0] * 24
        for row in rows:
            hour = int(row[0])
            cnt  = int(row[1])
            if 0 <= hour <= 23:
                hourly[hour] = cnt

        total_in_range = sum(hourly)
        peak_hour      = hourly.index(max(hourly)) if any(hourly) else 0

        return {
            "hourly":      hourly,
            "total_7d":    total_in_range,
            "peak_hour":   peak_hour,
            "peak_count":  max(hourly),
            "period_days": 7,
        }

    except Exception as e:
        try:
            rows = db.execute(text("""
                SELECT
                    EXTRACT(HOUR FROM created_at)::INTEGER as hour,
                    COUNT(*) as cnt
                FROM audit_logs
                WHERE created_at >= :cutoff
                GROUP BY hour
                ORDER BY hour
            """), {"cutoff": cutoff}).fetchall()

            hourly = [0] * 24
            for row in rows:
                hourly[int(row[0])] = int(row[1])

            return {
                "hourly":      hourly,
                "total_7d":    sum(hourly),
                "peak_hour":   hourly.index(max(hourly)) if any(hourly) else 0,
                "peak_count":  max(hourly),
                "period_days": 7,
            }

        except Exception as e2:
            return {
                "hourly":      [0] * 24,
                "total_7d":    0,
                "peak_hour":   0,
                "peak_count":  0,
                "error":       str(e2),
            }


@router.get("/audit-logs")
def get_audit_logs(
    user_id:    Optional[int] = Query(None),
    action:     Optional[str] = Query(None),
    status_:    Optional[str] = Query(None, alias="status"),
    start_date: Optional[str] = Query(None),
    end_date:   Optional[str] = Query(None),
    page:       int           = Query(1, ge=1),
    page_size:  int           = Query(20, ge=1, le=100),
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db)
):
    """Get paginated audit logs with optional filters."""
    query = db.query(AuditLog)

    if user_id:
        query = query.filter(AuditLog.user_id == user_id)
    if action:
        query = query.filter(AuditLog.action.ilike(f"%{action}%"))
    if status_:
        query = query.filter(AuditLog.status == status_)
    if start_date:
        try:
            query = query.filter(AuditLog.created_at >= datetime.fromisoformat(start_date))
        except ValueError:
            pass
    if end_date:
        try:
            query = query.filter(AuditLog.created_at <= datetime.fromisoformat(end_date))
        except ValueError:
            pass

    total  = query.count()
    offset = (page - 1) * page_size
    logs   = query.order_by(desc(AuditLog.created_at)).offset(offset).limit(page_size).all()

    return {
        "total":       total,
        "page":        page,
        "page_size":   page_size,
        "total_pages": (total + page_size - 1) // page_size,
        "logs": [
            {
                "id":         l.id,
                "user_id":    l.user_id,
                "user_email": l.user_email,
                "action":     l.action,
                "details":    l.details,
                "ip_address": l.ip_address,
                "status":     l.status,
                "created_at": l.created_at.isoformat() if l.created_at else None,
            }
            for l in logs
        ],
    }


# ══ ADMIN NOTIFICATIONS ══════════════════════════════════════════════════════

@router.get("/notifications/count")
def get_admin_notification_count(
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Lightweight endpoint for the badge count in the header."""
    from models.alert          import AnomalyAlert
    from models.upgrade_request import UpgradeRequest

    try:
        anomaly_count = db.query(AnomalyAlert).filter(
            AnomalyAlert.acknowledged == False
        ).count()
    except Exception:
        anomaly_count = 0

    try:
        upgrade_count = db.query(UpgradeRequest).filter(
            UpgradeRequest.status == "pending"
        ).count()
    except Exception:
        upgrade_count = 0

    total = anomaly_count + upgrade_count
    return {"total": total, "anomaly_count": anomaly_count, "upgrade_count": upgrade_count}


@router.get("/notifications")
def get_admin_notifications(
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Combined list: unresolved anomaly alerts + pending upgrade requests."""
    from models.alert          import AnomalyAlert
    from models.upgrade_request import UpgradeRequest
    from routes.upgrade         import PLAN_DISPLAY

    notifications = []

    # ── Anomaly alerts ────────────────────────────────────────────────────────
    alerts = db.query(AnomalyAlert).filter(
        AnomalyAlert.acknowledged == False
    ).order_by(desc(AnomalyAlert.created_at)).limit(50).all()

    for a in alerts:
        notifications.append({
            "id":         a.id,
            "type":       "anomaly",
            "title":      f"Anomaly detected — {a.coin}",
            "message":    (
                a.description or
                f"Isolation Forest score {float(a.score or 0):.3f} — severity {(a.severity or 'low').upper()}"
            ),
            "severity":   a.severity or "low",
            "coin":       a.coin,
            "score":      float(a.score or 0),
            "created_at": a.created_at.isoformat() if a.created_at else None,
            "resolved":   False,
        })

    # ── Upgrade requests ──────────────────────────────────────────────────────
    upgrades = db.query(UpgradeRequest).filter(
        UpgradeRequest.status == "pending"
    ).order_by(desc(UpgradeRequest.created_at)).limit(20).all()

    for u in upgrades:
        current_label   = PLAN_DISPLAY.get(u.current_role,   u.current_role or "Analyst")
        requested_label = PLAN_DISPLAY.get(u.requested_role, u.requested_role or "Trader")
        notifications.append({
            "id":             u.id,
            "type":           "upgrade",
            "title":          f"Upgrade request — {u.user_name or f'User #{u.user_id}'}",
            "message":        f"{u.user_email} wants to upgrade from {current_label} to {requested_label}",
            "severity":       "medium",
            "user_id":        u.user_id,
            "user_name":      u.user_name,
            "user_email":     u.user_email,
            "current_role":   u.current_role,
            "requested_role": u.requested_role,
            "current_label":  current_label,
            "requested_label":requested_label,
            "created_at":     u.created_at.isoformat() if u.created_at else None,
            "resolved":       False,
        })

    # Sort combined by date desc
    def _dt(n):
        try:
            return datetime.fromisoformat(n["created_at"][:19])
        except Exception:
            return datetime.min

    notifications.sort(key=_dt, reverse=True)

    return {
        "notifications": notifications,
        "total":         len(notifications),
        "anomaly_count": len(alerts),
        "upgrade_count": len(upgrades),
    }


@router.post("/notifications/resolve-anomaly/{alert_id}")
def resolve_anomaly_notification(
    alert_id:     int,
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Mark an anomaly alert as acknowledged."""
    from models.alert import AnomalyAlert

    alert = db.query(AnomalyAlert).filter(AnomalyAlert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")

    alert.acknowledged = True
    db.commit()
    return {"status": "resolved", "id": alert_id}


@router.post("/notifications/approve-upgrade/{request_id}")
def approve_upgrade_notification(
    request_id:   int,
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Approve an upgrade request — updates user role, sends email, logs audit."""
    from models.upgrade_request import UpgradeRequest
    from models.user            import User as UserModel
    from services.audit_service import log_action

    req = db.query(UpgradeRequest).filter(UpgradeRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Upgrade request not found")
    if req.status != "pending":
        raise HTTPException(status_code=400, detail=f"Request already {req.status}")

    req.status      = "approved"
    req.reviewed_by = current_user.id
    req.reviewed_at = datetime.utcnow()

    user = db.query(UserModel).filter(UserModel.id == req.user_id).first()
    if user:
        user.role = req.requested_role

    db.commit()

    try:
        from services.email_service import send_upgrade_approved
        from routes.upgrade         import PLAN_DISPLAY
        send_upgrade_approved(
            to_email   = req.user_email,
            full_name  = req.user_name,
            new_plan   = PLAN_DISPLAY.get(req.requested_role, req.requested_role),
            admin_note = None,
        )
    except Exception:
        pass

    log_action(db, action="UPGRADE_APPROVED", user_id=current_user.id,
               details=f"Request #{request_id} for {req.user_email}")

    return {"status": "approved", "id": request_id, "new_role": req.requested_role}


@router.post("/notifications/reject-upgrade/{request_id}")
def reject_upgrade_notification(
    request_id:   int,
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Reject an upgrade request."""
    from models.upgrade_request import UpgradeRequest
    from services.audit_service import log_action

    req = db.query(UpgradeRequest).filter(UpgradeRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
    if req.status != "pending":
        raise HTTPException(status_code=400, detail=f"Request already {req.status}")

    req.status      = "rejected"
    req.reviewed_by = current_user.id
    req.reviewed_at = datetime.utcnow()
    db.commit()

    try:
        from services.email_service import send_upgrade_rejected
        from routes.upgrade         import PLAN_DISPLAY
        send_upgrade_rejected(
            to_email       = req.user_email,
            full_name      = req.user_name,
            requested_plan = PLAN_DISPLAY.get(req.requested_role, req.requested_role),
            admin_note     = None,
        )
    except Exception:
        pass

    log_action(db, action="UPGRADE_REJECTED", user_id=current_user.id,
               details=f"Request #{request_id} for {req.user_email}")

    return {"status": "rejected", "id": request_id}


# ══ ADMIN REPORTS ════════════════════════════════════════════════════════════

import io as _io
import csv as _csv
import zipfile as _zipfile
from fastapi.responses import StreamingResponse

_ADMIN_REPORT_TYPES = {
    "portfolio_summary":   "Portfolio Summary",
    "performance_analysis":"Performance Analysis",
    "risk_anomaly":        "Risk & Anomaly Report",
    "sentiment_analysis":  "Sentiment Analysis",
    "trade_history":       "Trade History",
    "system_audit":        "System Audit",
}


def _admin_time_ago(dt):
    if not dt:
        return "just now"
    diff = datetime.utcnow() - dt
    secs = int(diff.total_seconds())
    if secs < 3600:  return f"{secs // 60}m ago"
    if secs < 86400: return f"{secs // 3600}h ago"
    return f"{secs // 86400}d ago"


def _admin_file_size(content: str) -> str:
    b = len(content.encode("utf-8"))
    if b < 1024:          return f"{b} B"
    if b < 1024 * 1024:   return f"{b // 1024} KB"
    return f"{b / (1024*1024):.1f} MB"


@router.get("/reports/history")
def get_admin_report_history(
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Get all generated reports for admin panel."""
    from models.report import Report

    reports = db.query(Report).order_by(desc(Report.created_at)).limit(50).all()

    return {
        "reports": [{
            "id":          r.id,
            "report_type": r.report_type,
            "type_name":   _ADMIN_REPORT_TYPES.get(r.report_type, r.report_type),
            "period":      r.period or "30D",
            "format":      r.format or "csv",
            "file_size":   r.file_size or "—",
            "status":      r.status or "completed",
            "user_id":     r.user_id,
            "created_at":  r.created_at.isoformat() if r.created_at else None,
            "time_ago":    _admin_time_ago(r.created_at),
        } for r in reports],
        "total": len(reports),
    }


@router.post("/reports/generate/{report_type}")
def admin_generate_report(
    report_type:  str,
    period:       str     = Query("30D"),
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Generate a system-wide admin report and return downloadable CSV."""
    if report_type not in _ADMIN_REPORT_TYPES:
        raise HTTPException(status_code=400, detail=f"Unknown report type: {report_type}")

    days   = {"7D": 7, "30D": 30, "90D": 90, "1Y": 365}.get(period, 30)
    cutoff = datetime.utcnow() - timedelta(days=days)

    generators = {
        "portfolio_summary":    _rpt_portfolio_summary,
        "performance_analysis": _rpt_performance_analysis,
        "risk_anomaly":         _rpt_risk_anomaly,
        "sentiment_analysis":   _rpt_sentiment_analysis,
        "trade_history":        _rpt_trade_history,
        "system_audit":         _rpt_system_audit,
    }

    try:
        content, rows = generators[report_type](db, cutoff)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Report generation failed: {str(e)}")

    file_size = _admin_file_size(content)

    try:
        from models.report import Report
        rec = Report(
            user_id     = current_user.id,
            report_type = report_type,
            period      = period,
            status      = "completed",
            format      = "csv",
            file_size   = file_size,
        )
        db.add(rec)
        db.commit()
    except Exception:
        pass

    type_name = _ADMIN_REPORT_TYPES[report_type].replace(" ", "_")
    filename  = f"NEXUS_ADMIN_{type_name}_{period}_{datetime.utcnow().strftime('%Y%m%d')}.csv"

    return StreamingResponse(
        _io.StringIO(content),
        media_type = "text/csv",
        headers    = {
            "Content-Disposition": f"attachment; filename={filename}",
            "X-Row-Count":         str(rows),
            "X-File-Size":         file_size,
            "Access-Control-Expose-Headers": "Content-Disposition,X-Row-Count,X-File-Size",
        }
    )


@router.get("/reports/export-all")
def admin_export_all(
    period:       str     = Query("30D"),
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Export all six report types as a single ZIP file."""
    days   = {"7D": 7, "30D": 30, "90D": 90, "1Y": 365}.get(period, 30)
    cutoff = datetime.utcnow() - timedelta(days=days)

    generators = {
        "portfolio_summary":    _rpt_portfolio_summary,
        "performance_analysis": _rpt_performance_analysis,
        "risk_anomaly":         _rpt_risk_anomaly,
        "sentiment_analysis":   _rpt_sentiment_analysis,
        "trade_history":        _rpt_trade_history,
        "system_audit":         _rpt_system_audit,
    }

    zip_buf = _io.BytesIO()
    with _zipfile.ZipFile(zip_buf, "w", _zipfile.ZIP_DEFLATED) as zf:
        for rtype, fn in generators.items():
            try:
                content, _ = fn(db, cutoff)
                zf.writestr(f"nexus_admin_{rtype}_{period}.csv", content)
            except Exception as e:
                zf.writestr(f"nexus_admin_{rtype}_ERROR.txt", f"Error: {e}")
        zf.writestr("README.txt", (
            f"NEXUS Admin Export — {period}\n"
            f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}\n"
            f"Reports: {len(generators)}\n"
        ))
    zip_buf.seek(0)

    filename = f"NEXUS_ADMIN_ALL_{period}_{datetime.utcnow().strftime('%Y%m%d')}.zip"
    return StreamingResponse(
        zip_buf,
        media_type = "application/zip",
        headers    = {
            "Content-Disposition": f"attachment; filename={filename}",
            "Access-Control-Expose-Headers": "Content-Disposition",
        }
    )


@router.delete("/reports/{report_id}")
def delete_admin_report(
    report_id:    int,
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Delete a report record from history."""
    from models.report import Report

    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    db.delete(report)
    db.commit()
    return {"deleted": True, "id": report_id}


# ── Report generator functions ────────────────────────────────────────────────

def _rpt_portfolio_summary(db, cutoff):
    from models.holding   import Holding
    from models.price     import CryptoPrice
    from models.portfolio import Portfolio
    from models.user      import User as _U
    from collections      import defaultdict

    out = _io.StringIO()
    w   = _csv.writer(out)
    w.writerow(["NEXUS Admin — Portfolio Summary"])
    w.writerow([f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}"])
    w.writerow([])
    w.writerow(["User ID","User Email","Symbol","Quantity","Entry Price",
                "Current Price","Current Value","P&L","P&L %","Portfolio Weight %"])

    holdings = db.query(Holding).all()
    # Build portfolio_id → user_id mapping
    port_map = {p.id: p.user_id for p in db.query(Portfolio).all()}
    user_map = {u.id: u.email for u in db.query(_U).all()}

    by_port = defaultdict(list)
    for h in holdings:
        by_port[h.portfolio_id].append(h)

    rows = 0
    for port_id, hs in by_port.items():
        uid   = port_map.get(port_id, 0)
        email = user_map.get(uid, f"user_{uid}")

        total_val = 0
        data = []
        for h in hs:
            pr = db.query(CryptoPrice).filter(
                CryptoPrice.symbol == h.symbol
            ).order_by(desc(CryptoPrice.timestamp)).first()
            current = float(pr.price) if pr else float(h.entry_price)
            qty     = float(h.quantity)
            entry   = float(h.entry_price)
            cur_val = qty * current
            cost    = qty * entry
            pnl     = cur_val - cost
            pnl_pct = (pnl / cost * 100) if cost > 0 else 0
            total_val += cur_val
            data.append(dict(symbol=h.symbol, qty=qty, entry=entry,
                             current=current, cur_val=cur_val, pnl=pnl, pnl_pct=pnl_pct))

        for d in data:
            weight = (d["cur_val"] / total_val * 100) if total_val > 0 else 0
            w.writerow([uid, email, d["symbol"],
                        round(d["qty"],8), round(d["entry"],4), round(d["current"],4),
                        round(d["cur_val"],2), round(d["pnl"],2),
                        round(d["pnl_pct"],2), round(weight,2)])
            rows += 1

    return out.getvalue(), rows


def _rpt_performance_analysis(db, cutoff):
    from models.price import CryptoPrice
    import statistics

    out = _io.StringIO()
    w   = _csv.writer(out)
    w.writerow(["NEXUS Admin — Performance Analysis"])
    w.writerow([f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}"])
    w.writerow([f"Period: Since {cutoff.strftime('%Y-%m-%d')}"])
    w.writerow([])
    w.writerow(["Symbol","Start Price","Current Price","Period Return %",
                "Volatility %","7D Change %","24H Change %","Price Records"])

    coins = ["BTC","ETH","BNB","SOL","ADA","XRP","DOGE","MATIC","AVAX","LINK"]
    rows  = 0

    for coin in coins:
        start_rec = db.query(CryptoPrice).filter(
            CryptoPrice.symbol    == coin,
            CryptoPrice.timestamp >= cutoff,
        ).order_by(CryptoPrice.timestamp).first()

        curr_rec = db.query(CryptoPrice).filter(
            CryptoPrice.symbol == coin
        ).order_by(desc(CryptoPrice.timestamp)).first()

        if not curr_rec:
            continue

        current  = float(curr_rec.price)
        change24 = float(curr_rec.price_change_24h or 0)
        start    = float(start_rec.price) if start_rec else current
        ret      = (current - start) / start * 100 if start > 0 else 0

        week_ago  = datetime.utcnow() - timedelta(days=7)
        week_recs = db.query(CryptoPrice).filter(
            CryptoPrice.symbol    == coin,
            CryptoPrice.timestamp >= week_ago,
        ).order_by(CryptoPrice.timestamp).all()

        change7d, vol = 0, 0
        if len(week_recs) >= 2:
            prices_list = [float(p.price) for p in week_recs]
            change7d    = (prices_list[-1] - prices_list[0]) / prices_list[0] * 100 if prices_list[0] else 0
            rets_list   = [(prices_list[i] - prices_list[i-1]) / prices_list[i-1]
                           for i in range(1, len(prices_list)) if prices_list[i-1]]
            if len(rets_list) > 1:
                try:
                    vol = statistics.stdev(rets_list) * (252 ** 0.5) * 100
                except Exception:
                    pass

        count = db.query(CryptoPrice).filter(
            CryptoPrice.symbol    == coin,
            CryptoPrice.timestamp >= cutoff,
        ).count()

        w.writerow([coin, round(start,4), round(current,4), round(ret,2),
                    round(vol,2), round(change7d,2), round(change24,2), count])
        rows += 1

    return out.getvalue(), rows


def _rpt_risk_anomaly(db, cutoff):
    from models.alert import AnomalyAlert

    out = _io.StringIO()
    w   = _csv.writer(out)
    w.writerow(["NEXUS Admin — Risk & Anomaly Report"])
    w.writerow([f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}"])
    w.writerow([])

    alerts = db.query(AnomalyAlert).filter(
        AnomalyAlert.created_at >= cutoff
    ).order_by(desc(AnomalyAlert.created_at)).all()

    w.writerow(["SUMMARY"])
    w.writerow(["Total Alerts", len(alerts)])
    for sev in ["critical","high","medium","low"]:
        w.writerow([sev.upper(), sum(1 for a in alerts if a.severity == sev)])
    w.writerow([])
    w.writerow(["Coin","Severity","Score","Alert Type","Description","Detected At","Acknowledged"])

    for a in alerts:
        w.writerow([
            a.coin, a.severity,
            round(float(a.score or 0), 4),
            a.alert_type or "",
            (a.description or "")[:120],
            a.created_at.strftime("%Y-%m-%d %H:%M") if a.created_at else "",
            bool(a.acknowledged),
        ])

    return out.getvalue(), len(alerts)


def _rpt_sentiment_analysis(db, cutoff):
    from models.news import NewsArticle

    out = _io.StringIO()
    w   = _csv.writer(out)
    w.writerow(["NEXUS Admin — Sentiment Analysis Report"])
    w.writerow([f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}"])
    w.writerow(["Model: FinBERT"])
    w.writerow([])
    w.writerow(["COIN SUMMARY"])
    w.writerow(["Coin","Articles","Avg Score","Label","Bullish %","Bearish %","Neutral %"])

    coins = ["BTC","ETH","BNB","SOL","ADA","XRP","DOGE","MATIC","AVAX","LINK"]
    for coin in coins:
        arts = db.query(NewsArticle).filter(
            NewsArticle.coin         == coin,
            NewsArticle.processed    == 1,
            NewsArticle.published_at >= cutoff,
        ).all()
        if not arts:
            continue
        scores  = [float(a.sentiment_score or 0) for a in arts]
        avg     = sum(scores) / len(scores) if scores else 0
        n       = len(arts)
        bullish = sum(1 for a in arts if (a.sentiment_label or "").upper() in ["BULLISH","POSITIVE"])
        bearish = sum(1 for a in arts if (a.sentiment_label or "").upper() in ["BEARISH","NEGATIVE"])
        neutral = sum(1 for a in arts if (a.sentiment_label or "").upper() == "NEUTRAL")
        label   = "BULLISH" if avg > 0.1 else "BEARISH" if avg < -0.1 else "NEUTRAL"
        w.writerow([coin, n, round(avg,4), label,
                    round(bullish/n*100,1), round(bearish/n*100,1), round(neutral/n*100,1)])

    w.writerow([])
    w.writerow(["ARTICLE DETAIL"])
    w.writerow(["Title","Coin","Source","Sentiment Label","Score","Published"])

    all_arts = db.query(NewsArticle).filter(
        NewsArticle.processed    == 1,
        NewsArticle.published_at >= cutoff,
    ).order_by(desc(NewsArticle.published_at)).limit(500).all()

    for a in all_arts:
        w.writerow([
            (a.title or "")[:100], a.coin, a.source or "",
            a.sentiment_label or "NEUTRAL",
            round(float(a.sentiment_score or 0), 4),
            a.published_at.strftime("%Y-%m-%d") if a.published_at else "",
        ])

    return out.getvalue(), len(all_arts)


def _rpt_trade_history(db, cutoff):
    out = _io.StringIO()
    w   = _csv.writer(out)
    w.writerow(["NEXUS Admin — Trade History"])
    w.writerow([f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}"])
    w.writerow([])
    w.writerow(["Order ID","User ID","Exchange","Symbol","Side","Type",
                "Quantity","Status","Created At"])

    rows = 0
    try:
        from models.exchange import TradeOrder
        orders = db.query(TradeOrder).filter(
            TradeOrder.created_at >= cutoff
        ).order_by(desc(TradeOrder.created_at)).all()

        for o in orders:
            w.writerow([
                o.id, o.user_id, o.exchange or "",
                o.symbol, o.side, o.order_type or "MARKET",
                float(o.quantity or 0),
                o.status,
                o.created_at.strftime("%Y-%m-%d %H:%M") if o.created_at else "",
            ])
            rows += 1
    except Exception as e:
        w.writerow([f"Error: {e}"])

    if rows == 0:
        w.writerow(["No trades found for this period"])

    return out.getvalue(), rows


def _rpt_system_audit(db, cutoff):
    from models.audit import AuditLog as _AL

    out = _io.StringIO()
    w   = _csv.writer(out)
    w.writerow(["NEXUS Admin — System Audit Log"])
    w.writerow([f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}"])
    w.writerow([f"Period: Since {cutoff.strftime('%Y-%m-%d')}"])
    w.writerow([])
    w.writerow(["Timestamp","User ID","User Email","Action","Details","IP Address","Status"])

    logs = db.query(_AL).filter(
        _AL.created_at >= cutoff
    ).order_by(desc(_AL.created_at)).limit(10000).all()

    for l in logs:
        w.writerow([
            l.created_at.strftime("%Y-%m-%d %H:%M") if l.created_at else "",
            l.user_id or "system",
            l.user_email or "",
            l.action or "",
            (l.details or "")[:200],
            l.ip_address or "",
            l.status or "",
        ])

    return out.getvalue(), len(logs)


# ══ AI MODEL STATUS ═══════════════════════════════════════════════════════════

@router.get("/ai-models/status")
def get_ai_models_status(
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Get real status of all AI models — reads actual files and metadata."""
    import json as _json
    import time as _time
    from pathlib import Path
    from sqlalchemy import text as _text

    models_dir = Path(__file__).parent.parent / "ai" / "models"
    results    = {}

    # ── 1. Isolation Forest ──────────────────────────────────────────────
    try:
        from ai.anomaly import get_model_status as _iso_status, COINS as _COINS

        iso_info  = _iso_status()
        iso_coins_status = iso_info.get("models", {})

        pkl_files = list(models_dir.glob("isolation_forest_*.pkl")) if models_dir.exists() else []
        trained_coins = [f.stem.replace("isolation_forest_", "") for f in pkl_files]

        total_prices = db.query(CryptoPrice).count()

        # Read real metadata for each coin (anomaly_rate, n_samples, trained_at)
        coin_details = {}
        for coin in _COINS:
            meta_path = models_dir / f"metadata_{coin}.json"
            if meta_path.exists():
                try:
                    meta = _json.loads(meta_path.read_text())
                    coin_details[coin] = {
                        "n_samples":    meta.get("n_samples"),
                        "anomaly_rate": round(meta.get("anomaly_rate", 0) * 100, 2),
                        "trained_at":   meta.get("trained_at", "")[:16],
                        "n_features":   meta.get("n_features"),
                        "score_mean":   round(meta.get("score_mean", 0), 4),
                    }
                except Exception:
                    pass

        total_pkl_size = sum(f.stat().st_size for f in pkl_files)

        results["isolation_forest"] = {
            "name":             "Isolation Forest",
            "description":      "Anomaly Detection — Custom Built",
            "status":           "trained" if trained_coins else "not_trained",
            "trained_coins":    sorted(trained_coins),
            "total_coins":      10,
            "training_records": total_prices,
            "contamination":    0.05,
            "model_files":      len(pkl_files),
            "file_size_kb":     total_pkl_size // 1024,
            "coin_details":     coin_details,
        }
    except Exception as e:
        results["isolation_forest"] = {"name": "Isolation Forest", "status": "error", "error": str(e)}

    # ── 2. LSTM Sentiment ────────────────────────────────────────────────
    try:
        from ai.sentiment import get_model_status as _sent_status

        sent_info = _sent_status()

        lstm_h5  = models_dir / "nexus_lstm_sentiment.h5"
        lstm_cfg = models_dir / "nexus_lstm_config.json"
        lstm_met = models_dir / "nexus_lstm_metrics.json"

        lstm_exists = lstm_h5.exists()
        config_data  = {}
        metrics_data = {}

        if lstm_cfg.exists():
            config_data = _json.loads(lstm_cfg.read_text())
        if lstm_met.exists():
            metrics_data = _json.loads(lstm_met.read_text())

        lstm_file_kb = lstm_h5.stat().st_size // 1024 if lstm_exists else 0

        total_articles     = db.query(NewsArticle).count()
        processed_articles = db.query(NewsArticle).filter(NewsArticle.processed == 1).count()

        results["lstm_sentiment"] = {
            "name":               "LSTM Sentiment",
            "description":        "FinBERT + Custom LSTM — Ensemble",
            "status":             "active" if lstm_exists else "not_trained",
            "finbert_loaded":     sent_info.get("finbert", {}).get("loaded", False),
            "lstm_file_exists":   lstm_exists,
            "lstm_file_kb":       lstm_file_kb,
            "total_articles":     total_articles,
            "processed_articles": processed_articles,
            "coverage_pct":       round(processed_articles / total_articles * 100 if total_articles else 0, 1),
            # Real metrics from nexus_lstm_metrics.json
            "test_accuracy":     metrics_data.get("test_accuracy"),
            "best_val_accuracy": metrics_data.get("best_val_acc") or config_data.get("best_val_accuracy"),
            "epochs_trained":    metrics_data.get("epochs_trained"),
            "training_size":     metrics_data.get("training_size"),
            "dataset":           config_data.get("dataset"),
            "vocab_size":        config_data.get("vocab_size"),
            "max_seq_length":    config_data.get("max_seq_length"),
            "trained_at":        (config_data.get("trained_at") or "")[:16],
        }
    except Exception as e:
        results["lstm_sentiment"] = {"name": "LSTM Sentiment", "status": "error", "error": str(e)}

    # ── 3. Prophet Forecast ──────────────────────────────────────────────
    try:
        prophet_pkls   = list(models_dir.glob("prophet_*.pkl"))       if models_dir.exists() else []
        forecast_jsons = list(models_dir.glob("forecast_[A-Z]*.json")) if models_dir.exists() else []
        meta_jsons     = list(models_dir.glob("forecast_meta_*.json")) if models_dir.exists() else []

        forecasting_coins = sorted([f.stem.replace("prophet_", "") for f in prophet_pkls])
        total_prices      = db.query(CryptoPrice).count()

        # Read accuracy from forecast_meta_*.json (real MAPE)
        coin_accuracy = {}
        for jf in meta_jsons:
            try:
                data = _json.loads(jf.read_text())
                coin = jf.stem.replace("forecast_meta_", "")
                coin_accuracy[coin] = {
                    "mape":       data.get("mape"),
                    "quality":    data.get("quality"),
                    "direction":  data.get("direction"),
                    "change_pct": data.get("change_pct"),
                    "trained_at": (data.get("trained_at") or "")[:16],
                    "n_samples":  data.get("n_samples"),
                }
            except Exception:
                pass

        results["prophet_forecast"] = {
            "name":              "Prophet Forecast",
            "description":       "Facebook Prophet — Time Series",
            "status":            "active" if prophet_pkls else "not_trained",
            "coins_forecasting": len(prophet_pkls),
            "forecast_horizon":  14,
            "training_points":   total_prices,
            "model_files":       len(prophet_pkls),
            "forecast_files":    len(forecast_jsons),
            "forecasting_coins": forecasting_coins,
            "coin_accuracy":     coin_accuracy,
        }
    except Exception as e:
        results["prophet_forecast"] = {"name": "Prophet Forecast", "status": "error", "error": str(e)}

    # ── 4. Portfolio Optimizer ───────────────────────────────────────────
    try:
        import pypfopt
        pypfopt_ver = pypfopt.__version__

        last_result = None
        try:
            row = db.execute(_text("""
                SELECT notes, created_at FROM model_training_history
                WHERE model_name = 'portfolio_optimizer'
                ORDER BY created_at DESC LIMIT 1
            """)).fetchone()
            if row and row[0]:
                last_result = _json.loads(row[0])
                last_result["ran_at"] = str(row[1])[:16] if row[1] else None
        except Exception:
            pass

        results["portfolio_optimizer"] = {
            "name":            "Portfolio Optimizer",
            "description":     "PyPortfolioOpt — Markowitz EF",
            "status":          "active",
            "algorithm":       "Markowitz Efficient Frontier",
            "objective":       "Max Sharpe Ratio",
            "pypfopt_version": pypfopt_ver,
            "last_result":     last_result,
        }
    except ImportError:
        results["portfolio_optimizer"] = {"name": "Portfolio Optimizer", "status": "not_installed", "error": "pypfopt not installed"}
    except Exception as e:
        results["portfolio_optimizer"] = {"name": "Portfolio Optimizer", "status": "error", "error": str(e)}

    # ── Training history from DB ─────────────────────────────────────────
    try:
        from sqlalchemy import text as _t
        rows = db.execute(_t("""
            SELECT model_name, trigger, records, accuracy, duration_s, status, notes, created_at
            FROM model_training_history ORDER BY created_at DESC LIMIT 20
        """)).fetchall()
        training_history = [{
            "model_name":   r[0],
            "trigger":      r[1],
            "records":      r[2],
            "accuracy":     r[3],
            "duration_s":   r[4],
            "duration_str": (f"{int((r[4] or 0)//60)}m {int((r[4] or 0)%60)}s" if r[4] else "—"),
            "status":       r[5],
            "notes":        r[6],
            "created_at":   str(r[7])[:16] if r[7] else "",
        } for r in rows]
    except Exception:
        training_history = []

    return {
        "models":            results,
        "training_history":  training_history,
        "models_dir":        str(models_dir),
        "models_dir_exists": models_dir.exists(),
    }


@router.post("/ai-models/retrain/{model_name}")
def retrain_model_by_name(
    model_name:   str,
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Retrain a specific AI model and record history in DB."""
    import time as _t
    import json as _j
    from models.model_history import ModelTrainingHistory

    allowed = {"isolation_forest", "prophet", "lstm_sentiment", "portfolio_optimizer"}
    if model_name not in allowed:
        raise HTTPException(status_code=400, detail=f"Unknown model. Choose: {', '.join(allowed)}")

    start   = _t.time()
    records = 0
    accuracy = None
    status  = "success"
    notes   = None

    try:
        if model_name == "isolation_forest":
            from ai.anomaly import train_all_models
            result  = train_all_models(db)
            records = result.get("trained", 0) * 172  # approx samples per coin
            notes   = f"Trained {result.get('trained',0)}/{result.get('total',10)} coins"

        elif model_name == "prophet":
            from ai.forecast import train_all_models as _train_prophet
            result  = _train_prophet(db)
            records = result.get("trained", 0)
            notes   = f"Trained {result.get('trained',0)} forecast models"

        elif model_name == "lstm_sentiment":
            notes  = "LSTM retraining requires GPU — trigger via Colab training script"
            status = "skipped"

        elif model_name == "portfolio_optimizer":
            from ai.optimization import optimize_portfolio
            coins  = ["BTC","ETH","BNB","SOL","ADA","XRP","DOGE","AVAX","LINK"]
            result = optimize_portfolio(db, coins, strategy="max_sharpe")
            if result and result.get("strategy") != "equal_weight":
                ret  = result.get("expected_annual_return")
                vol  = result.get("annual_volatility")
                shr  = result.get("sharpe_ratio")
                notes = _j.dumps({
                    "expected_return": ret,
                    "volatility":      vol,
                    "sharpe_ratio":    shr,
                    "weights":         result.get("weights"),
                })
            else:
                notes = _j.dumps(result or {})

    except Exception as e:
        status = "failed"
        notes  = str(e)

    duration = round(_t.time() - start, 1)

    hist = ModelTrainingHistory(
        model_name = model_name,
        trigger    = "manual",
        records    = records or None,
        accuracy   = accuracy,
        duration_s = duration,
        status     = status,
        notes      = notes,
    )
    db.add(hist)
    try:
        db.commit()
    except Exception:
        db.rollback()

    from services.audit_service import log_action
    log_action(db, "ADMIN_MODEL_RETRAIN", user_id=current_user.id,
               details=f"Retrained {model_name}: {status} ({duration}s)")

    return {
        "status":     status,
        "model":      model_name,
        "duration_s": duration,
        "records":    records,
        "notes":      notes,
    }


@router.post("/ai-models/retrain")
def retrain_model(
    model:        str,
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Legacy retrain endpoint — delegates to retrain_model_by_name."""
    return retrain_model_by_name(model, current_user, db)


@router.get("/ai-models/download/{model_name}")
def download_model_file(
    model_name:   str,
    current_user: User = Depends(require_admin),
):
    """Download a trained model file."""
    from pathlib import Path
    from fastapi.responses import FileResponse

    models_dir = Path(__file__).parent.parent / "ai" / "models"

    file_map = {
        "isolation_forest_BTC": models_dir / "isolation_forest_BTC.pkl",
        "lstm_sentiment":       models_dir / "nexus_lstm_sentiment.h5",
        "prophet_BTC":          models_dir / "prophet_BTC.pkl",
    }

    # Allow any isolation_forest_XXX or prophet_XXX
    path = file_map.get(model_name)
    if path is None:
        # Try direct match
        candidate = models_dir / f"{model_name}.pkl"
        if candidate.exists():
            path = candidate
        else:
            candidate2 = models_dir / model_name
            if candidate2.exists():
                path = candidate2

    if path is None or not path.exists():
        raise HTTPException(status_code=404, detail=f"No model file found for {model_name}")

    return FileResponse(
        path       = str(path),
        filename   = path.name,
        media_type = "application/octet-stream",
    )


# ══ SYSTEM HEALTH ═════════════════════════════════════════════════════════════

@router.get("/system/health")
def get_system_health(
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db)
):
    """Get system health metrics — CPU, memory, disk, database, scheduler."""
    import platform

    cpu_percent    = 0.0
    memory_percent = 0.0
    disk_percent   = 0.0

    try:
        import psutil
        cpu_percent    = psutil.cpu_percent(interval=0.1)
        mem            = psutil.virtual_memory()
        memory_percent = mem.percent
        disk           = psutil.disk_usage('/')
        disk_percent   = disk.percent
    except ImportError:
        pass

    try:
        db_stats = {
            "price_records":  db.query(CryptoPrice).count(),
            "news_articles":  db.query(NewsArticle).count(),
            "anomaly_alerts": db.query(AnomalyAlert).count(),
            "users":          db.query(User).count(),
            "audit_logs":     db.query(AuditLog).count(),
            "holdings":       db.query(Holding).count(),
        }
    except Exception as e:
        db_stats = {"error": str(e)}

    try:
        from data.scheduler import get_scheduler_status
        scheduler = get_scheduler_status()
    except Exception:
        scheduler = {"running": False, "jobs": []}

    return {
        "system": {
            "platform":       platform.system(),
            "python_version": platform.python_version(),
            "cpu_percent":    cpu_percent,
            "memory_percent": memory_percent,
            "disk_percent":   disk_percent,
        },
        "database":    db_stats,
        "scheduler":   scheduler,
        "api_version": "1.0.0",
        "timestamp":   datetime.utcnow().isoformat(),
    }


@router.post("/system/trigger-job")
def trigger_scheduler_job(
    job_id:       str,
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db)
):
    """Manually trigger a scheduler job by ID."""
    valid_jobs = [
        "price_fetch", "news_fetch", "sentiment_processing",
        "anomaly_detection", "portfolio_refresh", "cleanup"
    ]
    if job_id not in valid_jobs:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid job_id. Valid: {', '.join(valid_jobs)}"
        )

    try:
        from data.scheduler import trigger_job
        result = trigger_job(job_id)

        from services.audit_service import log_action
        log_action(
            db, "ADMIN_JOB_TRIGGERED",
            user_id = current_user.id,
            details = f"Manually triggered: {job_id}"
        )

        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to trigger job: {str(e)}")


# ══ GLOBAL SEARCH ═════════════════════════════════════════════════════════════

@router.get("/search")
def admin_search(
    q:            str     = Query("", min_length=1),
    limit:        int     = Query(10),
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Global admin search across pages, users, alerts, and reports."""
    from models.report import Report
    from sqlalchemy    import or_

    q_lower = q.strip().lower()
    q_like  = f"%{q_lower}%"
    results = []

    # ── Navigation pages ────────────────────────────────────────────────────
    NAV_PAGES = [
        {"title": "Dashboard",     "path": "/dashboard",     "icon": "grid",     "desc": "Overview and stats"},
        {"title": "AI Models",     "path": "/ai-models",     "icon": "brain",    "desc": "Model status and retraining"},
        {"title": "Alerts",        "path": "/alerts",        "icon": "alert",    "desc": "Anomaly alerts management"},
        {"title": "Data Monitor",  "path": "/data",          "icon": "database", "desc": "Prices, news, and data pipeline"},
        {"title": "Reports",       "path": "/reports",       "icon": "file",     "desc": "Generate and download reports"},
        {"title": "Notifications", "path": "/notifications", "icon": "bell",     "desc": "Upgrade requests and alerts"},
        {"title": "Users",         "path": "/users",         "icon": "users",    "desc": "User management"},
        {"title": "Audit Trail",   "path": "/audit",         "icon": "shield",   "desc": "System audit logs"},
        {"title": "My Profile",    "path": "/profile",       "icon": "user",     "desc": "Admin account settings"},
        {"title": "System",        "path": "/system",        "icon": "settings", "desc": "System health and configuration"},
        {"title": "Portfolio",     "path": "/portfolio",     "icon": "chart",    "desc": "Portfolio overview across users"},
    ]

    for page in NAV_PAGES:
        if q_lower in page["title"].lower() or q_lower in page["desc"].lower():
            results.append({
                "type":  "page",
                "title": page["title"],
                "desc":  page["desc"],
                "path":  page["path"],
                "icon":  page["icon"],
            })

    # ── Users ────────────────────────────────────────────────────────────────
    try:
        users = (
            db.query(User)
            .filter(or_(
                User.full_name.ilike(q_like),
                User.email.ilike(q_like),
                User.role.ilike(q_like),
            ))
            .limit(5)
            .all()
        )
        for u in users:
            results.append({
                "type":  "user",
                "title": u.full_name or u.email,
                "desc":  f"{u.email} · {u.role or 'analyst'}",
                "path":  "/users",
                "icon":  "user",
                "meta":  {"id": u.id, "role": u.role, "email": u.email},
            })
    except Exception:
        pass

    # ── Anomaly alerts ───────────────────────────────────────────────────────
    try:
        alerts = (
            db.query(AnomalyAlert)
            .filter(or_(
                AnomalyAlert.coin.ilike(q_like),
                AnomalyAlert.severity.ilike(q_like),
                AnomalyAlert.description.ilike(q_like),
            ))
            .order_by(desc(AnomalyAlert.created_at))
            .limit(4)
            .all()
        )
        for a in alerts:
            results.append({
                "type":  "alert",
                "title": f"{a.coin} — {(a.severity or 'low').upper()} anomaly",
                "desc":  f"Score: {float(a.score or 0):.3f} · "
                         f"{'Resolved' if a.acknowledged else 'Active'}",
                "path":  "/alerts",
                "icon":  "alert",
                "meta":  {"id": a.id, "severity": a.severity, "coin": a.coin},
            })
    except Exception:
        pass

    # ── Reports ──────────────────────────────────────────────────────────────
    REPORT_NAMES = {
        "portfolio_summary":    "Portfolio Summary",
        "performance_analysis": "Performance Analysis",
        "risk_anomaly":         "Risk & Anomaly Report",
        "sentiment_analysis":   "Sentiment Analysis",
        "trade_history":        "Trade History",
        "system_audit":         "System Audit",
    }
    try:
        reports = (
            db.query(Report)
            .filter(or_(
                Report.report_type.ilike(q_like),
                Report.period.ilike(q_like),
            ))
            .order_by(desc(Report.created_at))
            .limit(3)
            .all()
        )
        for r in reports:
            results.append({
                "type":  "report",
                "title": REPORT_NAMES.get(r.report_type, r.report_type),
                "desc":  f"Period: {r.period or '—'} · {r.format or 'csv'} · Generated by #{r.user_id}",
                "path":  "/reports",
                "icon":  "file",
            })
    except Exception:
        pass

    trimmed = results[:limit]
    return {
        "query":   q,
        "results": trimmed,
        "total":   len(trimmed),
        "grouped": {
            "pages":   [r for r in trimmed if r["type"] == "page"],
            "users":   [r for r in trimmed if r["type"] == "user"],
            "alerts":  [r for r in trimmed if r["type"] == "alert"],
            "reports": [r for r in trimmed if r["type"] == "report"],
        },
    }


# ══ DATA MONITOR ══════════════════════════════════════════════════════════════

@router.get("/data/prices")
def get_price_data(
    symbol:    Optional[str] = Query(None),
    page:      int           = Query(1, ge=1),
    page_size: int           = Query(20, ge=1, le=100),
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db)
):
    """Get price records for data monitor page."""
    query = db.query(CryptoPrice)
    if symbol:
        query = query.filter(CryptoPrice.symbol == symbol.upper())

    total  = query.count()
    offset = (page - 1) * page_size
    prices = query.order_by(desc(CryptoPrice.timestamp)).offset(offset).limit(page_size).all()

    return {
        "total":     total,
        "page":      page,
        "page_size": page_size,
        "prices": [
            {
                "id":               p.id,
                "symbol":           p.symbol,
                "price":            p.price,
                "volume_24h":       p.volume_24h,
                "price_change_24h": p.price_change_24h,
                "timestamp":        p.timestamp.isoformat() if p.timestamp else None,
            }
            for p in prices
        ],
    }


@router.get("/data/news")
def get_news_data(
    coin:      Optional[str] = Query(None),
    processed: Optional[int] = Query(None),
    page:      int           = Query(1, ge=1),
    page_size: int           = Query(20, ge=1, le=100),
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db)
):
    """Get news articles for data monitor page."""
    query = db.query(NewsArticle)
    if coin:
        query = query.filter(NewsArticle.coin == coin.upper())
    if processed is not None:
        query = query.filter(NewsArticle.processed == processed)

    total    = query.count()
    offset   = (page - 1) * page_size
    articles = query.order_by(desc(NewsArticle.published_at)).offset(offset).limit(page_size).all()

    return {
        "total":     total,
        "page":      page,
        "page_size": page_size,
        "articles": [
            {
                "id":              a.id,
                "title":           a.title,
                "source":          a.source,
                "coin":            a.coin,
                "sentiment_label": getattr(a, "sentiment_label", None),
                "sentiment_score": getattr(a, "sentiment_score", None),
                "processed":       a.processed,
                "published_at":    a.published_at.isoformat() if a.published_at else None,
            }
            for a in articles
        ],
    }


@router.get("/data/alerts")
def get_all_alerts(
    coin:         Optional[str]  = Query(None),
    severity:     Optional[str]  = Query(None),
    acknowledged: Optional[bool] = Query(None),
    page:         int            = Query(1, ge=1),
    page_size:    int            = Query(20, ge=1, le=100),
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db)
):
    """Get all anomaly alerts for admin data monitor."""
    query = db.query(AnomalyAlert)
    if coin:
        query = query.filter(AnomalyAlert.symbol == coin.upper())
    if severity:
        query = query.filter(AnomalyAlert.severity == severity)
    if acknowledged is not None:
        query = query.filter(AnomalyAlert.acknowledged == acknowledged)

    total  = query.count()
    offset = (page - 1) * page_size
    alerts = query.order_by(desc(AnomalyAlert.created_at)).offset(offset).limit(page_size).all()

    return {
        "total":     total,
        "page":      page,
        "page_size": page_size,
        "alerts": [
            {
                "id":           a.id,
                "coin":         getattr(a, "coin", None),
                "symbol":       getattr(a, "symbol", None),
                "score":        a.score,
                "severity":     a.severity,
                "description":  a.description,
                "acknowledged": a.acknowledged,
                "created_at":   a.created_at.isoformat() if a.created_at else None,
            }
            for a in alerts
        ],
    }


# ══ CHART DATA ENDPOINTS ══════════════════════════════════════════════════════

@router.get("/charts/hourly-fetches")
def get_hourly_fetches(
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Real hourly price fetch counts for last 24 hours."""
    from sqlalchemy import text as sql_text

    cutoff = datetime.utcnow() - timedelta(hours=24)
    try:
        rows = db.execute(sql_text("""
            SELECT
                CAST(strftime('%H', timestamp) AS INTEGER) as hour,
                COUNT(*) as cnt
            FROM crypto_prices
            WHERE timestamp >= :cutoff
            GROUP BY hour
            ORDER BY hour
        """), {"cutoff": cutoff}).fetchall()

        hourly = [0] * 24
        for r in rows:
            h = int(r[0])
            if 0 <= h <= 23:
                hourly[h] = int(r[1])

        return {
            "hourly":     hourly,
            "total_24h":  sum(hourly),
            "peak_hour":  hourly.index(max(hourly)) if any(hourly) else 0,
            "categories": [f"{str(i).zfill(2)}h" for i in range(24)],
        }
    except Exception as e:
        return {
            "hourly":     [0] * 24,
            "total_24h":  0,
            "error":      str(e),
            "categories": [f"{str(i).zfill(2)}h" for i in range(24)],
        }


@router.get("/charts/daily-alerts")
def get_daily_alerts(
    days:         int     = 30,
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Real daily alert counts for last N days."""
    from sqlalchemy import text as sql_text
    from datetime import date

    cutoff = datetime.utcnow() - timedelta(days=days)
    try:
        rows = db.execute(sql_text("""
            SELECT
                DATE(created_at) as day,
                COUNT(*) as cnt
            FROM anomaly_alerts
            WHERE created_at >= :cutoff
            GROUP BY day
            ORDER BY day
        """), {"cutoff": cutoff}).fetchall()

        day_map = {str(r[0]): int(r[1]) for r in rows}

        daily_counts = []
        daily_labels = []
        today = datetime.utcnow().date()

        for i in range(days):
            d   = today - timedelta(days=days - 1 - i)
            key = str(d)
            daily_counts.append(day_map.get(key, 0))
            daily_labels.append(f"{d.month}/{d.day}")

        return {
            "daily":       daily_counts,
            "categories":  daily_labels,
            "total":       sum(daily_counts),
            "period_days": days,
        }
    except Exception as e:
        return {
            "daily":      [0] * days,
            "categories": [str(i) for i in range(days)],
            "total":      0,
            "error":      str(e),
        }


@router.get("/charts/sentiment-timeline")
def get_sentiment_timeline(
    days:         int     = 30,
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Real daily average sentiment score per coin."""
    from sqlalchemy import text as sql_text

    cutoff = datetime.utcnow() - timedelta(days=days)
    coins  = ["BTC", "ETH", "SOL", "BNB"]

    try:
        rows = db.execute(sql_text("""
            SELECT
                coin,
                DATE(published_at) as day,
                AVG(sentiment_score) as avg_score
            FROM news_articles
            WHERE processed    = 1
              AND coin         IN ('BTC','ETH','SOL','BNB')
              AND published_at >= :cutoff
            GROUP BY coin, day
            ORDER BY coin, day
        """), {"cutoff": cutoff}).fetchall()

        today = datetime.utcnow().date()
        dates = [
            str(today - timedelta(days=days - 1 - i))
            for i in range(days)
        ]
        categories = [
            f"{int(d.split('-')[1])}/{int(d.split('-')[2])}"
            for d in dates
        ]

        coin_data = {c: {d: None for d in dates} for c in coins}
        for row in rows:
            coin  = row[0]
            day   = str(row[1])
            score = float(row[2]) if row[2] is not None else None
            if coin in coin_data and day in coin_data[coin]:
                coin_data[coin][day] = round(score, 3) if score is not None else 0

        series = []
        for coin in coins:
            data = [
                coin_data[coin].get(d) if coin_data[coin].get(d) is not None else 0
                for d in dates
            ]
            series.append({"name": coin, "data": data})

        has_data = any(any(v != 0 for v in s["data"]) for s in series)

        return {
            "series":      series,
            "categories":  categories,
            "has_data":    has_data,
            "period_days": days,
        }
    except Exception as e:
        return {
            "series":     [{"name": c, "data": [0] * days} for c in coins],
            "categories": [str(i) for i in range(days)],
            "has_data":   False,
            "error":      str(e),
        }


@router.get("/charts/portfolio-overview")
def get_portfolio_overview(
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Real holdings across all users with live P&L."""
    from models.holding   import Holding
    from models.portfolio import Portfolio
    from models.user      import User as UserModel

    holdings = db.query(Holding).all()

    if not holdings:
        return {
            "holdings":         [],
            "total_portfolios": 0,
            "total_holdings":   0,
            "total_value":      0,
            "total_pnl":        0,
        }

    # Latest price per symbol
    symbols = list({h.symbol for h in holdings})
    prices  = {}
    for sym in symbols:
        rec = (
            db.query(CryptoPrice)
            .filter(CryptoPrice.symbol == sym)
            .order_by(desc(CryptoPrice.timestamp))
            .first()
        )
        if rec:
            prices[sym] = float(rec.price)

    # Portfolio → user mapping
    portfolio_ids = list({h.portfolio_id for h in holdings})
    portfolios    = {
        p.id: p for p in db.query(Portfolio).filter(Portfolio.id.in_(portfolio_ids)).all()
    }
    user_ids = list({p.user_id for p in portfolios.values()})
    users    = {
        u.id: u for u in db.query(UserModel).filter(UserModel.id.in_(user_ids)).all()
    }

    result      = []
    total_value = 0.0
    total_pnl   = 0.0

    for h in holdings:
        port          = portfolios.get(h.portfolio_id)
        user          = users.get(port.user_id) if port else None
        user_name     = (user.full_name or user.email) if user else f"User #{h.portfolio_id}"
        user_email    = user.email if user else ""
        current_price = prices.get(h.symbol, float(h.entry_price))
        qty           = float(h.quantity)
        entry         = float(h.entry_price)
        cur_val       = qty * current_price
        cost          = qty * entry
        pnl           = cur_val - cost
        pnl_pct       = (pnl / cost * 100) if cost > 0 else 0.0

        total_value += cur_val
        total_pnl   += pnl

        result.append({
            "id":            h.id,
            "user_id":       port.user_id if port else 0,
            "user_name":     user_name,
            "user_email":    user_email,
            "symbol":        h.symbol,
            "quantity":      round(qty,           8),
            "entry_price":   round(entry,          4),
            "current_price": round(current_price,  4),
            "current_value": round(cur_val,        2),
            "cost_basis":    round(cost,           2),
            "pnl":           round(pnl,            2),
            "pnl_pct":       round(pnl_pct,        2),
            "pnl_positive":  pnl >= 0,
        })

    result.sort(key=lambda x: x["current_value"], reverse=True)

    return {
        "holdings":         result,
        "total_portfolios": len({h["user_id"] for h in result}),
        "total_holdings":   len(result),
        "total_value":      round(total_value, 2),
        "total_pnl":        round(total_pnl,   2),
    }
