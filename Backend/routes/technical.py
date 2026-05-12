from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import Optional
from dependencies import get_db, get_current_user
from models.user import User
from services.indicator_service import (
    calculate_indicators,
    calculate_custom_indicator,
    get_ohlcv_dataframe
)
from pydantic import BaseModel

router = APIRouter()

VALID_COINS = [
    "BTC", "ETH", "BNB", "SOL", "ADA",
    "XRP", "DOGE", "MATIC", "AVAX", "LINK"
]


@router.get("/{symbol}/ohlcv")
def get_ohlcv(
    symbol:  str,
    days:    int = Query(90,  ge=1,   le=365),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get OHLCV candlestick data for a symbol.
    Used by the Technical Analysis chart.
    Returns timestamps + open/high/low/close/volume arrays.
    """
    symbol = symbol.upper()
    if symbol not in VALID_COINS:
        from fastapi import HTTPException
        raise HTTPException(
            status_code=400,
            detail=f"Invalid symbol. Valid: {', '.join(VALID_COINS)}"
        )

    df = get_ohlcv_dataframe(db, symbol, days)

    if df.empty:
        return {
            "symbol":     symbol,
            "timestamps": [],
            "ohlcv":      {"open":[], "high":[], "low":[], "close":[], "volume":[]},
            "message":    "No data yet. Run preload_history.py first."
        }

    return {
        "symbol":     symbol,
        "days":       days,
        "count":      len(df),
        "timestamps": [t.isoformat() for t in df.index],
        "ohlcv": {
            "open":   [round(float(v), 6) for v in df["open"]],
            "high":   [round(float(v), 6) for v in df["high"]],
            "low":    [round(float(v), 6) for v in df["low"]],
            "close":  [round(float(v), 6) for v in df["close"]],
            "volume": [round(float(v), 2) for v in df["volume"]],
        }
    }


@router.get("/{symbol}/indicators")
def get_indicators(
    symbol:      str,
    indicators:  str   = Query("sma,ema,rsi,macd", description="Comma separated: sma,ema,rsi,macd,bb,vwap,atr"),
    days:        int   = Query(90,  ge=7,   le=365),
    sma_period:  int   = Query(20,  ge=2,   le=200),
    ema_period:  int   = Query(20,  ge=2,   le=200),
    rsi_period:  int   = Query(14,  ge=2,   le=50),
    bb_period:   int   = Query(20,  ge=2,   le=50),
    macd_fast:   int   = Query(12,  ge=2,   le=50),
    macd_slow:   int   = Query(26,  ge=5,   le=100),
    macd_signal: int   = Query(9,   ge=2,   le=50),
    db: Session        = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Calculate technical indicators for a symbol.
    Pass indicators as comma-separated list.
    Example: /technical/BTC/indicators?indicators=sma,ema,rsi,macd,bb
    """
    symbol = symbol.upper()
    if symbol not in VALID_COINS:
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail="Invalid symbol")

    indicator_list = [i.strip() for i in indicators.split(",") if i.strip()]

    return calculate_indicators(
        db           = db,
        symbol       = symbol,
        indicators   = indicator_list,
        days         = days,
        sma_period   = sma_period,
        ema_period   = ema_period,
        rsi_period   = rsi_period,
        bb_period    = bb_period,
        macd_fast    = macd_fast,
        macd_slow    = macd_slow,
        macd_signal  = macd_signal,
    )


class CustomIndicatorRequest(BaseModel):
    symbol:  str
    formula: str
    days:    int = 90


@router.post("/custom-indicator")
def run_custom_indicator(
    body:         CustomIndicatorRequest,
    db: Session   = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Run a custom Python indicator formula on price data.
    Formula receives: close, open, high, low, volume (pandas Series)
    Must assign output to 'result' variable.

    Example formula:
        result = close.rolling(10).mean() - close.rolling(30).mean()
    """
    symbol = body.symbol.upper()
    if symbol not in VALID_COINS:
        from fastapi import HTTPException
        raise HTTPException(status_code=400, detail="Invalid symbol")

    return calculate_custom_indicator(
        db      = db,
        symbol  = symbol,
        formula = body.formula,
        days    = body.days,
    )


@router.get("/symbols")
def get_symbols(current_user: User = Depends(get_current_user)):
    """Get list of all tracked symbols."""
    return {"symbols": VALID_COINS}
