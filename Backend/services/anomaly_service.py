from sqlalchemy.orm import Session
from fastapi import HTTPException
from repositories import alert_repo


def get_active_alerts(db: Session) -> dict:
    rows = alert_repo.get_active_alerts(db)
    alerts = [
        {
            "id":          r.id,
            "coin":        r.coin,
            "alert_type":  r.alert_type,
            "score":       r.score,
            "severity":    r.severity,
            "description": r.description,
            "acknowledged": bool(r.acknowledged),
            "created_at":  r.created_at,
        }
        for r in rows
    ]
    return {"total": len(alerts), "alerts": alerts}


def acknowledge_alert(db: Session, alert_id: int) -> dict:
    success = alert_repo.acknowledge_alert(db, alert_id)
    if not success:
        raise HTTPException(status_code=404, detail="Alert not found")
    return {"message": "Alert acknowledged", "alert_id": alert_id}


def get_model_status() -> dict:
    from ai.anomaly import get_model_status as _get_status
    return _get_status()


def run_detection(db: Session) -> dict:
    from ai.anomaly import run_detection_all_coins
    return run_detection_all_coins(db)


def train_models(db: Session) -> dict:
    from ai.anomaly import train_all_models
    return train_all_models(db)
