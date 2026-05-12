from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel, validator
from typing import Optional
import datetime

from dependencies import get_db, get_current_user
from models.user import User

router = APIRouter()

VALID_COINS = [
    "BTC","ETH","BNB","SOL","ADA",
    "XRP","DOGE","MATIC","AVAX","LINK"
]


@router.get("/latest")
def get_latest_signals(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """
    Get latest AI fusion signal for all 10 coins.
    Sorted by strength then score deviation from neutral.
    Returns STRONG signals first.

    Used by AI Signals page as main data source.
    """
    from ai.signals import get_latest_signals as _get_latest

    signals = _get_latest(db)

    strong   = [s for s in signals if s.get("strength") == "STRONG"]
    moderate = [s for s in signals if s.get("strength") == "MODERATE"]
    weak     = [s for s in signals if s.get("strength") == "WEAK"]
    none_sig = [s for s in signals if s.get("strength") in ["NONE", None]]

    return {
        "signals": signals,
        "summary": {
            "strong_count":   len(strong),
            "moderate_count": len(moderate),
            "weak_count":     len(weak),
            "none_count":     len(none_sig),
            "bullish_count":  sum(1 for s in signals if s.get("direction") == "BULLISH"),
            "bearish_count":  sum(1 for s in signals if s.get("direction") == "BEARISH"),
        },
        "generated_at": datetime.datetime.utcnow().isoformat(),
    }


@router.get("/{symbol}/breakdown")
def get_signal_breakdown(
    symbol:       str,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """
    Get detailed breakdown of how each model
    contributed to the signal for a coin.
    Shows individual scores and weights.
    """
    symbol = symbol.upper()
    if symbol not in VALID_COINS:
        raise HTTPException(status_code=400, detail="Invalid symbol")

    from ai.signals import (
        score_from_anomaly,
        score_from_forecast,
        score_from_analogues,
        score_from_technical,
        fuse_signals,
        WEIGHTS,
    )

    anomaly_s   = score_from_anomaly(db, symbol)
    forecast_s  = score_from_forecast(symbol)
    analogues_s = score_from_analogues(db, symbol)
    technical_s = score_from_technical(db, symbol)

    fusion = fuse_signals(anomaly_s, forecast_s, analogues_s, technical_s)

    return {
        "symbol": symbol,
        "fusion": fusion,
        "models": {
            "anomaly": {
                "name":       "Isolation Forest",
                "weight":     WEIGHTS["anomaly"],
                "weight_pct": WEIGHTS["anomaly"] * 100,
                **anomaly_s,
            },
            "forecast": {
                "name":       "Prophet Forecasting",
                "weight":     WEIGHTS["forecast"],
                "weight_pct": WEIGHTS["forecast"] * 100,
                **forecast_s,
            },
            "analogues": {
                "name":       "Historical Analogues",
                "weight":     WEIGHTS["analogues"],
                "weight_pct": WEIGHTS["analogues"] * 100,
                **analogues_s,
            },
            "technical": {
                "name":       "Technical Indicators",
                "weight":     WEIGHTS["technical"],
                "weight_pct": WEIGHTS["technical"] * 100,
                **technical_s,
            },
        },
    }


@router.get("/{symbol}")
def get_coin_signal(
    symbol:       str,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """
    Get detailed AI signal for a specific coin.
    Includes individual model scores breakdown.
    """
    symbol = symbol.upper()
    if symbol not in VALID_COINS:
        raise HTTPException(status_code=400, detail="Invalid symbol")

    from ai.signals import generate_signal

    return generate_signal(db, symbol)
