from sqlalchemy.orm import Session
from models.alert import AnomalyAlert
from datetime import datetime, timezone


def get_active_alerts(db: Session, limit: int = 20) -> list:
    return (
        db.query(AnomalyAlert)
        .filter(AnomalyAlert.acknowledged == 0)
        .order_by(AnomalyAlert.created_at.desc())
        .limit(limit)
        .all()
    )


def get_all_alerts(db: Session, coin: str = None, limit: int = 50) -> list:
    query = db.query(AnomalyAlert)
    if coin:
        query = query.filter(AnomalyAlert.coin == coin.upper())
    return query.order_by(AnomalyAlert.created_at.desc()).limit(limit).all()


def save_alert(
    db: Session,
    coin: str,
    score: float,
    severity: str,
    description: str,
    alert_type: str = None,
) -> AnomalyAlert:
    alert = AnomalyAlert(
        coin=coin.upper(),
        alert_type=alert_type,
        score=score,
        severity=severity,
        description=description,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return alert


def acknowledge_alert(db: Session, alert_id: int) -> bool:
    alert = db.query(AnomalyAlert).filter(AnomalyAlert.id == alert_id).first()
    if not alert:
        return False
    alert.acknowledged = True
    db.commit()
    return True
