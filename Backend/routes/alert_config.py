import json
import logging
from typing import Optional, List, Dict, Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from dependencies import get_db, get_current_user
from models.user import User
from services import notification_service

router = APIRouter()
logger = logging.getLogger("nexus.alert_config")

SUPPORTED_COINS = ['BTC', 'ETH', 'SOL', 'BNB', 'ADA', 'XRP', 'DOGE', 'AVAX', 'MATIC', 'LINK']
SUPPORTED_INDICATORS = ['RSI', 'Sentiment Score', 'Anomaly Score', 'Price Change%', 'Volume Change%']
SUPPORTED_OPERATORS  = ['>', '<', '>=', '<=', '=']

DEFAULT_COIN_CFG = {"enabled": True, "min_score": 0.5, "severity": "medium"}


def _load_coin_config(user: User) -> Dict[str, Any]:
    try:
        if user.coin_alert_config:
            return json.loads(user.coin_alert_config)
    except Exception:
        pass
    return {coin: DEFAULT_COIN_CFG.copy() for coin in SUPPORTED_COINS}


def _load_custom_signals(user: User) -> List[Dict]:
    try:
        if user.custom_signals:
            return json.loads(user.custom_signals)
    except Exception:
        pass
    return []


class CoinRule(BaseModel):
    enabled:   bool  = True
    min_score: float = 0.5
    severity:  str   = "medium"


class CustomSignal(BaseModel):
    indicator: str
    operator:  str
    value:     float


class AlertConfigUpdate(BaseModel):
    sensitivity:    Optional[float]            = None
    coin_configs:   Optional[Dict[str, CoinRule]] = None
    custom_signals: Optional[List[CustomSignal]]  = None


class TestAlertRequest(BaseModel):
    coin:     str = "BTC"
    severity: str = "high"
    score:    float = 0.85


@router.get("/config")
def get_alert_config(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    coin_cfg = _load_coin_config(current_user)
    # Ensure all supported coins are present
    for coin in SUPPORTED_COINS:
        if coin not in coin_cfg:
            coin_cfg[coin] = DEFAULT_COIN_CFG.copy()

    return {
        "sensitivity":    current_user.anomaly_sensitivity or 7.0,
        "coin_configs":   coin_cfg,
        "custom_signals": _load_custom_signals(current_user),
        "available": {
            "coins":      SUPPORTED_COINS,
            "indicators": SUPPORTED_INDICATORS,
            "operators":  SUPPORTED_OPERATORS,
            "severities": ["low", "medium", "high", "critical"],
        },
    }


@router.patch("/config")
def update_alert_config(
    body:         AlertConfigUpdate,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    if body.sensitivity is not None:
        val = max(1.0, min(10.0, body.sensitivity))
        current_user.anomaly_sensitivity = val

    if body.coin_configs is not None:
        merged = _load_coin_config(current_user)
        for coin, rule in body.coin_configs.items():
            if coin in SUPPORTED_COINS:
                merged[coin] = {
                    "enabled":   rule.enabled,
                    "min_score": max(0.0, min(1.0, rule.min_score)),
                    "severity":  rule.severity,
                }
        current_user.coin_alert_config = json.dumps(merged)

    if body.custom_signals is not None:
        validated = []
        for sig in body.custom_signals:
            if sig.indicator in SUPPORTED_INDICATORS and sig.operator in SUPPORTED_OPERATORS:
                validated.append({
                    "indicator": sig.indicator,
                    "operator":  sig.operator,
                    "value":     sig.value,
                })
        current_user.custom_signals = json.dumps(validated)

    try:
        db.commit()
        db.refresh(current_user)
    except Exception as e:
        db.rollback()
        logger.error(f"Failed to save alert config for user {current_user.id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to save configuration")

    return {"saved": True}


@router.post("/test-alert")
def send_test_alert(
    body:         TestAlertRequest,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    coin = body.coin.upper()
    if coin not in SUPPORTED_COINS:
        raise HTTPException(status_code=400, detail=f"Unsupported coin: {coin}")

    try:
        notification_service.create_anomaly_notification(
            db       = db,
            user_id  = current_user.id,
            coin     = coin,
            severity = body.severity,
            score    = body.score,
            details  = f"Test alert for {coin}. Anomaly score {body.score:.2f}. Severity: {body.severity.upper()}.",
        )
        return {"sent": True, "coin": coin, "severity": body.severity}
    except Exception as e:
        logger.error(f"Test alert failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to send test alert")
