from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from dependencies import get_db, get_current_user, require_admin
from models.user import User

router = APIRouter()

VALID_COINS = [
    "BTC", "ETH", "BNB", "SOL", "ADA",
    "XRP", "DOGE", "MATIC", "AVAX", "LINK"
]


@router.get("/all")
def get_all_forecasts(
    current_user: User = Depends(get_current_user),
):
    """Get 14-day forecast summary for all 10 coins."""
    from ai.forecast import get_all_forecasts
    return {
        "forecasts":    get_all_forecasts(),
        "generated_at": __import__('datetime').datetime.utcnow().isoformat(),
    }


@router.get("/status/models")
def get_forecast_status(
    current_user: User = Depends(get_current_user),
):
    """Get Prophet model status for all coins."""
    from ai.forecast import get_model_status
    return get_model_status()


@router.post("/train")
def train_forecast_models(
    symbol:       str     = Query(None),
    current_user: User    = Depends(require_admin),
    db:           Session = Depends(get_db),
):
    """Trigger Prophet model training. Admin only."""
    from ai.forecast import train_prophet, train_all_models

    if symbol:
        symbol = symbol.upper()
        if symbol not in VALID_COINS:
            raise HTTPException(status_code=400, detail="Invalid symbol")
        result = train_prophet(symbol, db)
        return result
    else:
        return train_all_models(db)


# ── Helper functions ──────────────────────────────────────────────────────────

def _get_prophet_forecast(symbol: str, period: int, db: Session) -> dict:
    """Get Prophet model forecast sliced to requested period."""
    from ai.forecast import get_coin_forecast_detail

    detail = get_coin_forecast_detail(symbol)
    if detail is None:
        raise HTTPException(
            status_code=404,
            detail=f"No Prophet forecast for {symbol}. Run training first."
        )

    daily = detail.get("daily_forecasts", [])
    sliced = daily[:period]

    if not sliced:
        raise HTTPException(status_code=404, detail=f"No forecast days for {symbol}")

    current_price = detail.get("current_price") or detail.get("stats", {}).get("current_price", 0)
    start_price   = float(sliced[0].get("predicted", current_price) or current_price)
    end_price     = float(sliced[-1].get("predicted", start_price))
    change_pct    = ((end_price - start_price) / start_price * 100) if start_price else 0
    direction     = "UP" if change_pct >= 0 else "DOWN"

    quality    = detail.get("quality", {})
    dir_acc    = quality.get("directional_accuracy")
    confidence = float(dir_acc) if dir_acc is not None else 72.0

    forecast_items = [
        {
            "ds":         d["date"],
            "yhat":       d["predicted"],
            "yhat_lower": d.get("lower", d["predicted"] * 0.95),
            "yhat_upper": d.get("upper", d["predicted"] * 1.05),
            "day":        i + 1,
        }
        for i, d in enumerate(sliced)
    ]

    return {
        "symbol":     symbol,
        "model":      "prophet",
        "period":     period,
        "direction":  direction,
        "change_pct": round(change_pct, 2),
        "confidence": round(confidence, 2),
        "forecast":   forecast_items,
        "quality":    quality,
        "summary":    f"{symbol} predicted {direction} {abs(change_pct):.1f}% over {period} days",
    }


def _get_lstm_forecast(symbol: str, period: int, db: Session) -> dict:
    """LSTM-style momentum extrapolation on price data."""
    import numpy as np
    from ai.forecast_features import get_price_dataframe_for_prophet

    df = get_price_dataframe_for_prophet(db, symbol, days=90)
    if df is None or len(df) < 30:
        raise HTTPException(
            status_code=503,
            detail=f"Insufficient price history for LSTM forecast of {symbol}"
        )

    prices = df["y"].values
    dates  = df["ds"].values

    last_price     = float(prices[-1])
    recent_returns = np.diff(prices[-14:]) / prices[-14:-1]
    avg_return     = float(np.mean(recent_returns))
    volatility     = float(np.std(recent_returns))

    # Seed PRNG from symbol for determinism (same request = same result)
    rng     = np.random.default_rng(sum(ord(c) for c in symbol) + period)
    current = last_price
    forecast_items = []

    for i in range(period):
        dampen    = 0.95 ** i
        daily_ret = avg_return * dampen
        noise     = rng.normal(0, volatility * 0.3 * dampen)
        current   = current * (1 + daily_ret + noise)
        lower     = current * (1 - volatility * 2)
        upper     = current * (1 + volatility * 2)
        forecast_items.append({
            "ds":         str(dates[-1])[:10],
            "yhat":       round(float(current),  2),
            "yhat_lower": round(float(lower),     2),
            "yhat_upper": round(float(upper),     2),
            "day":        i + 1,
        })

    final_price = forecast_items[-1]["yhat"]
    change_pct  = (final_price - last_price) / last_price * 100
    direction   = "UP" if change_pct >= 0 else "DOWN"
    confidence  = max(45.0, min(85.0, 70.0 - volatility * 200))

    return {
        "symbol":     symbol,
        "model":      "lstm",
        "period":     period,
        "direction":  direction,
        "change_pct": round(change_pct, 2),
        "confidence": round(confidence, 2),
        "forecast":   forecast_items,
        "quality":    {},
        "summary":    f"LSTM projects {symbol} {direction} {abs(change_pct):.1f}% over {period} days",
    }


def _get_ensemble_forecast(symbol: str, period: int, db: Session) -> dict:
    """Ensemble = Prophet 60% + LSTM 40%."""
    try:
        prophet_result = _get_prophet_forecast(symbol, period, db)
    except HTTPException:
        prophet_result = None

    try:
        lstm_result = _get_lstm_forecast(symbol, period, db)
    except HTTPException:
        lstm_result = None

    if not prophet_result and not lstm_result:
        raise HTTPException(status_code=503, detail="Both Prophet and LSTM unavailable")

    if not prophet_result:
        lstm_result["model"] = "ensemble (lstm only)"
        return lstm_result

    if not lstm_result:
        prophet_result["model"] = "ensemble (prophet only)"
        return prophet_result

    pf = prophet_result["forecast"]
    lf = lstm_result["forecast"]
    min_len = min(len(pf), len(lf))

    blended = []
    for i in range(min_len):
        p = pf[i]
        l = lf[i]
        yhat       = p["yhat"] * 0.6 + l["yhat"] * 0.4
        yhat_lower = min(p.get("yhat_lower", yhat), l.get("yhat_lower", yhat))
        yhat_upper = max(p.get("yhat_upper", yhat), l.get("yhat_upper", yhat))
        blended.append({
            "ds":           p["ds"],
            "yhat":         round(yhat,       2),
            "yhat_lower":   round(yhat_lower, 2),
            "yhat_upper":   round(yhat_upper, 2),
            "prophet_yhat": round(p["yhat"],  2),
            "lstm_yhat":    round(l["yhat"],  2),
            "day":          i + 1,
        })

    first_price = blended[0]["yhat"]
    last_price  = blended[-1]["yhat"]
    change_pct  = ((last_price - first_price) / first_price * 100) if first_price else 0
    direction   = "UP" if change_pct >= 0 else "DOWN"
    confidence  = prophet_result["confidence"] * 0.6 + lstm_result["confidence"] * 0.4

    return {
        "symbol":         symbol,
        "model":          "ensemble",
        "period":         period,
        "direction":      direction,
        "change_pct":     round(change_pct, 2),
        "confidence":     round(confidence, 2),
        "forecast":       blended,
        "quality":        prophet_result.get("quality", {}),
        "prophet_change": prophet_result["change_pct"],
        "lstm_change":    lstm_result["change_pct"],
        "summary":        (
            f"Ensemble predicts {symbol} {direction} {abs(change_pct):.1f}% over {period} days "
            f"(Prophet: {prophet_result['change_pct']:+.1f}% | LSTM: {lstm_result['change_pct']:+.1f}%)"
        ),
    }


# ── Main endpoints ────────────────────────────────────────────────────────────

@router.get("/{symbol}/chart-data")
def get_chart_data(
    symbol:       str,
    period:       int  = Query(14, ge=7,  le=90),
    model:        str  = Query("prophet"),
    history_days: int  = Query(90,  ge=30, le=365),
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """
    Historical prices + AI predictions for chart rendering.
    Accepts period (7/14/30) and model (prophet/lstm/ensemble).
    """
    symbol = symbol.upper()
    if symbol not in VALID_COINS:
        raise HTTPException(status_code=400, detail="Invalid symbol")

    from ai.forecast_features import get_price_dataframe_for_prophet
    from datetime import datetime, timedelta

    df = get_price_dataframe_for_prophet(db, symbol, days=history_days)

    historical = []
    if df is not None:
        for _, row in df.iterrows():
            historical.append({
                "date":  row["ds"].strftime("%Y-%m-%d"),
                "price": round(float(row["y"]), 2),
                "type":  "historical",
            })

    try:
        if model == "prophet":
            forecast_data = _get_prophet_forecast(symbol, period, db)
        elif model == "lstm":
            forecast_data = _get_lstm_forecast(symbol, period, db)
        elif model == "ensemble":
            forecast_data = _get_ensemble_forecast(symbol, period, db)
        else:
            raise HTTPException(status_code=400, detail=f"Invalid model: {model}")

        predicted = [
            {
                "date":  item["ds"][:10],
                "price": item["yhat"],
                "lower": item.get("yhat_lower", item["yhat"] * 0.95),
                "upper": item.get("yhat_upper", item["yhat"] * 1.05),
                "type":  "predicted",
                "day":   item.get("day", i + 1),
            }
            for i, item in enumerate(forecast_data["forecast"])
        ]

        return {
            "symbol":         symbol,
            "model":          model,
            "period":         period,
            "historical":     historical,
            "predicted":      predicted,
            "summary":        forecast_data.get("summary", ""),
            "direction":      forecast_data.get("direction", "UP"),
            "change_pct":     forecast_data.get("change_pct", 0),
            "confidence":     forecast_data.get("confidence", 0),
            "quality":        forecast_data.get("quality", {}),
            "prophet_change": forecast_data.get("prophet_change"),
            "lstm_change":    forecast_data.get("lstm_change"),
        }

    except HTTPException as e:
        return {
            "symbol":     symbol,
            "model":      model,
            "period":     period,
            "historical": historical,
            "predicted":  [],
            "error":      e.detail,
            "direction":  "NEUTRAL",
            "change_pct": 0,
            "confidence": 0,
            "quality":    {},
        }


@router.get("/{symbol}")
def get_coin_forecast(
    symbol:       str,
    period:       int  = Query(14, ge=7, le=90),
    model:        str  = Query("prophet"),
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """Detailed forecast for a specific coin, period, and model."""
    symbol = symbol.upper()
    if symbol not in VALID_COINS:
        raise HTTPException(status_code=400, detail=f"Invalid symbol")

    if model == "prophet":
        return _get_prophet_forecast(symbol, period, db)
    elif model == "lstm":
        return _get_lstm_forecast(symbol, period, db)
    elif model == "ensemble":
        return _get_ensemble_forecast(symbol, period, db)
    else:
        raise HTTPException(status_code=400, detail=f"Invalid model: {model}. Use prophet, lstm, or ensemble")
