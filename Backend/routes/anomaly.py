from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import desc
from dependencies import get_db, get_current_user
from models.user import User
from services import anomaly_service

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


def _format_alert(a):
    return {
        "id":           a.id,
        "symbol":       a.coin,
        "coin":         a.coin,
        "severity":     a.severity,
        "score":        float(a.score or 0),
        "description":  a.description or (
            f"{a.coin} anomaly detected by Isolation Forest. "
            f"Score {float(a.score or 0):.2f} exceeds threshold. "
            f"Severity: {(a.severity or 'low').upper()}. "
            f"Check Risk Monitor for full feature breakdown."
        ),
        "detected_at":  a.created_at.isoformat() if a.created_at else None,
        "created_at":   a.created_at.isoformat() if a.created_at else None,
        "acknowledged": bool(a.acknowledged),
        "time_ago":     _time_ago(a.created_at),
        "alert_type":   a.alert_type or f"isolation_forest_{a.severity or 'low'}",
    }


@router.get("/alerts/stats")
def get_alerts_stats(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    from models.alert import AnomalyAlert
    from sqlalchemy import func

    total    = db.query(AnomalyAlert).count()
    active   = db.query(AnomalyAlert).filter(AnomalyAlert.acknowledged == False).count()
    resolved = db.query(AnomalyAlert).filter(AnomalyAlert.acknowledged == True).count()
    high     = db.query(AnomalyAlert).filter(
        AnomalyAlert.severity == "high",
        AnomalyAlert.acknowledged == False,
    ).count()

    by_severity = {}
    for sev in ("critical", "high", "medium", "low"):
        by_severity[sev] = db.query(AnomalyAlert).filter(AnomalyAlert.severity == sev).count()

    coins = [
        r[0] for r in
        db.query(AnomalyAlert.coin).distinct().order_by(AnomalyAlert.coin).all()
    ]

    return {
        "total":       total,
        "active":      active,
        "resolved":    resolved,
        "high":        high,
        "by_severity": by_severity,
        "coins":       coins,
    }


@router.get("/alerts")
def get_alerts(
    page:         int  = Query(1,    ge=1),
    per_page:     int  = Query(20,   ge=1, le=100),
    severity:     str  = Query(None),
    coin:         str  = Query(None),
    status:       str  = Query(None),   # active | resolved | all
    search:       str  = Query(None),
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    from models.alert import AnomalyAlert

    query = db.query(AnomalyAlert)

    if severity and severity.lower() != "all":
        query = query.filter(AnomalyAlert.severity == severity.lower())
    if coin and coin.upper() != "ALL":
        query = query.filter(AnomalyAlert.coin == coin.upper())
    if status == "active":
        query = query.filter(AnomalyAlert.acknowledged == False)
    elif status == "resolved":
        query = query.filter(AnomalyAlert.acknowledged == True)
    if search:
        s = f"%{search.lower()}%"
        query = query.filter(
            (AnomalyAlert.coin.ilike(s)) |
            (AnomalyAlert.description.ilike(s)) |
            (AnomalyAlert.severity.ilike(s))
        )

    total  = query.count()
    offset = (page - 1) * per_page
    alerts = query.order_by(desc(AnomalyAlert.created_at)).offset(offset).limit(per_page).all()

    return {
        "alerts":     [_format_alert(a) for a in alerts],
        "total":      total,
        "page":       page,
        "per_page":   per_page,
        "total_pages": max(1, (total + per_page - 1) // per_page),
    }


@router.get("/alerts/live")
def get_live_alerts(
    limit:        int  = Query(20, ge=1, le=50),
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    from models.alert import AnomalyAlert

    cutoff = datetime.utcnow() - timedelta(hours=48)

    alerts = db.query(AnomalyAlert).filter(
        AnomalyAlert.acknowledged == False,
        AnomalyAlert.created_at   >= cutoff,
    ).order_by(desc(AnomalyAlert.score)).limit(limit).all()

    # If nothing in 48h, fall back to most recent unacknowledged
    if not alerts:
        alerts = db.query(AnomalyAlert).filter(
            AnomalyAlert.acknowledged == False,
        ).order_by(desc(AnomalyAlert.created_at)).limit(limit).all()

    return {
        "alerts": [_format_alert(a) for a in alerts],
        "count":  len(alerts),
    }


@router.post("/alerts/acknowledge-all")
def acknowledge_all_alerts(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    from models.alert import AnomalyAlert

    db.query(AnomalyAlert).filter(
        AnomalyAlert.acknowledged == False
    ).update({"acknowledged": True})
    db.commit()
    return {"acknowledged_all": True}


@router.post("/alerts/{alert_id}/acknowledge")
def acknowledge_alert(
    alert_id:     int,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    from models.alert import AnomalyAlert

    alert = db.query(AnomalyAlert).filter(AnomalyAlert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")

    alert.acknowledged = True
    db.commit()
    return {"acknowledged": True, "alert_id": alert_id}


@router.get("/status")
def get_anomaly_status(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    from models.alert import AnomalyAlert
    from datetime import datetime, timedelta

    cutoff_24h = datetime.utcnow() - timedelta(hours=24)
    total  = db.query(AnomalyAlert).count()
    recent = db.query(AnomalyAlert).filter(
        AnomalyAlert.created_at >= cutoff_24h
    ).count()

    severity_counts = {}
    for sev in ("critical", "high", "medium", "low"):
        severity_counts[sev] = db.query(AnomalyAlert).filter(
            AnomalyAlert.severity   == sev,
            AnomalyAlert.created_at >= cutoff_24h,
        ).count()

    return {
        "status":          "active",
        "total_alerts":    total,
        "alerts_24h":      recent,
        "severity_counts": severity_counts,
        "model":           "Isolation Forest",
        "features":        15,
        "check_interval":  "15 minutes",
    }


@router.post("/detect")
def run_detection(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    return anomaly_service.run_detection(db)


@router.post("/train")
def train_models(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    return anomaly_service.train_models(db)
