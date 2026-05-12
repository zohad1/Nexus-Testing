"""
NEXUS Prophet Price Forecasting Engine
Generates 14-day ahead price predictions for all
10 tracked cryptocurrencies.

Uses Facebook Prophet which is designed for:
  - Time series with strong seasonal patterns
  - Missing data handling
  - Trend changepoint detection
  - Uncertainty quantification

Crypto-specific tuning:
  - Weekly seasonality (crypto has strong weekly patterns)
  - No yearly seasonality (crypto too new and volatile)
  - High changepoint flexibility (crypto trends change fast)
  - Wide uncertainty intervals (crypto is volatile)
"""
import os
import json
import joblib
import logging
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from typing import Optional
from sqlalchemy.orm import Session

logger = logging.getLogger("nexus.ai.forecast")

# ── Constants ──────────────────────────────────────────────────

COINS = [
    "BTC", "ETH", "BNB", "SOL", "ADA",
    "XRP", "DOGE", "MATIC", "AVAX", "LINK"
]

MODELS_DIR = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "models"
)
os.makedirs(MODELS_DIR, exist_ok=True)

# Prophet hyperparameters tuned for crypto
# Crypto needs:
#   High changepoint_prior_scale: trends break suddenly
#   seasonality_prior_scale moderate: weekly patterns exist
#   High interval_width: crypto is volatile so wide bands
PROPHET_PARAMS = {
    "changepoint_prior_scale":  0.15,
    "seasonality_prior_scale":  10.0,
    "holidays_prior_scale":     10.0,
    "seasonality_mode":         "multiplicative",
    "interval_width":           0.80,
    "daily_seasonality":        False,
    "weekly_seasonality":       True,
    "yearly_seasonality":       False,
}


# ── Model Persistence ──────────────────────────────────────────

def get_model_path(symbol: str) -> str:
    return os.path.join(MODELS_DIR, f"prophet_{symbol}.pkl")

def get_forecast_path(symbol: str) -> str:
    return os.path.join(MODELS_DIR, f"forecast_{symbol}.json")

def get_metadata_path(symbol: str) -> str:
    return os.path.join(MODELS_DIR, f"forecast_meta_{symbol}.json")


# ── Training ───────────────────────────────────────────────────

def train_prophet(symbol: str, db: Session) -> dict:
    """
    Train Prophet model for a single coin.

    Steps:
      1. Load price history from database
      2. Format for Prophet (ds, y columns)
      3. Configure Prophet with crypto-specific params
      4. Fit model on historical data
      5. Generate 14-day forecast
      6. Save model and forecast to disk

    Returns dict with training results.
    """
    from prophet import Prophet
    from ai.forecast_features import (
        get_price_dataframe_for_prophet,
        get_forecast_stats,
        validate_forecast_quality,
    )

    logger.info(f"Training Prophet for {symbol}...")

    # Load and prepare data
    df = get_price_dataframe_for_prophet(db, symbol, days=90)

    if df is None:
        return {
            "symbol": symbol,
            "status": "skipped",
            "reason": "Insufficient price history",
        }

    # Suppress Prophet output (it is very verbose)
    import logging as _logging
    _logging.getLogger("prophet").setLevel(_logging.ERROR)
    _logging.getLogger("cmdstanpy").setLevel(_logging.ERROR)

    # Build and configure Prophet
    model = Prophet(**PROPHET_PARAMS)

    # Add crypto weekly seasonality
    # Crypto has predictable weekly patterns:
    #   Monday: often recovery after weekend
    #   Friday: often sell before weekend
    model.add_seasonality(
        name          = "crypto_weekly",
        period        = 7,
        fourier_order = 5,
    )

    # Fit the model
    try:
        model.fit(df[["ds", "y"]])
    except Exception as e:
        logger.error(f"Prophet fitting failed for {symbol}: {e}")
        return {
            "symbol": symbol,
            "status": "error",
            "error":  str(e),
        }

    # Generate 14-day forecast
    future   = model.make_future_dataframe(periods=14, freq="D")
    forecast = model.predict(future)

    # Get quality metrics
    quality = validate_forecast_quality(df, forecast)

    # Get forecast statistics
    stats = get_forecast_stats(df, forecast, days=14)

    # Save model
    joblib.dump(model, get_model_path(symbol))

    # Save forecast as JSON (for fast retrieval)
    forecast_data = {
        "symbol":        symbol,
        "generated_at":  datetime.utcnow().isoformat(),
        "current_price": stats.get("current_price", 0),
        "stats":         stats,
        "quality":       quality,
        "forecasts":     stats.get("daily_forecasts", []),
    }

    with open(get_forecast_path(symbol), "w") as f:
        json.dump(forecast_data, f, indent=2)

    # Save metadata
    metadata = {
        "symbol":     symbol,
        "trained_at": datetime.utcnow().isoformat(),
        "n_samples":  len(df),
        "mape":       quality.get("mape"),
        "quality":    quality.get("quality"),
        "direction":  stats.get("direction"),
        "change_pct": stats.get("change_pct"),
        "params":     PROPHET_PARAMS,
    }

    with open(get_metadata_path(symbol), "w") as f:
        json.dump(metadata, f, indent=2)

    direction  = stats.get("direction", "UNKNOWN")
    change_pct = stats.get("change_pct", 0)
    mape       = quality.get("mape", 0)

    logger.info(
        f"Prophet trained for {symbol}: "
        f"{direction} {change_pct:+.1f}% | "
        f"MAPE={mape:.1f}%"
    )

    return {
        "symbol":    symbol,
        "status":    "trained",
        "direction": direction,
        "change_pct": change_pct,
        "mape":      mape,
        "quality":   quality.get("quality"),
        "n_samples": len(df),
    }


def train_all_models(db: Session) -> dict:
    """
    Train Prophet models for all 10 coins.
    Called weekly by scheduler or on admin request.
    """
    results = {}

    for symbol in COINS:
        try:
            result = train_prophet(symbol, db)
            results[symbol] = result
        except Exception as e:
            logger.error(f"Prophet training failed for {symbol}: {e}")
            results[symbol] = {
                "symbol": symbol,
                "status": "error",
                "error":  str(e),
            }

    trained = sum(1 for r in results.values() if r.get("status") == "trained")
    skipped = sum(1 for r in results.values() if r.get("status") == "skipped")
    errors  = sum(1 for r in results.values() if r.get("status") == "error")

    logger.info(
        f"Prophet training complete: "
        f"{trained} trained, {skipped} skipped, {errors} errors"
    )

    return {
        "total":   len(COINS),
        "trained": trained,
        "skipped": skipped,
        "errors":  errors,
        "results": results,
    }


# ── Retrieval ──────────────────────────────────────────────────

def get_forecast(symbol: str) -> Optional[dict]:
    """
    Get stored forecast for a coin.
    Returns cached forecast (fast) instead of recomputing.
    Forecast is updated weekly by scheduler.
    """
    forecast_path = get_forecast_path(symbol)

    if not os.path.exists(forecast_path):
        return None

    with open(forecast_path) as f:
        data = json.load(f)

    # Add freshness indicator
    generated_at = datetime.fromisoformat(data["generated_at"])
    age_hours    = (datetime.utcnow() - generated_at).total_seconds() / 3600

    data["age_hours"] = round(age_hours, 1)
    data["is_fresh"]  = age_hours < 24
    data["is_stale"]  = age_hours > 168

    return data


def get_all_forecasts() -> list:
    """
    Get forecasts for all 10 coins.
    Used by Dashboard and AI Signals page.
    """
    results = []

    for symbol in COINS:
        forecast = get_forecast(symbol)

        if forecast is None:
            results.append({
                "symbol":     symbol,
                "status":     "not_trained",
                "direction":  "UNKNOWN",
                "change_pct": 0,
            })
            continue

        stats = forecast.get("stats", {})

        results.append({
            "symbol":          symbol,
            "status":          "active",
            "direction":       stats.get("direction", "UNKNOWN"),
            "change_pct":      stats.get("change_pct", 0),
            "current_price":   stats.get("current_price", 0),
            "price_14d":       stats.get("predicted_price_14d", 0),
            "confidence_band": stats.get("confidence_band_pct", 0),
            "generated_at":    forecast.get("generated_at"),
            "age_hours":       forecast.get("age_hours", 0),
            "quality":         forecast.get("quality", {}).get("quality"),
            "mape":            forecast.get("quality", {}).get("mape"),
        })

    return results


def get_coin_forecast_detail(symbol: str) -> Optional[dict]:
    """
    Get detailed forecast for a single coin.
    Used by Forecast page for a selected coin.
    """
    symbol   = symbol.upper()
    forecast = get_forecast(symbol)

    if forecast is None:
        return None

    return {
        "symbol":          symbol,
        "current_price":   forecast.get("current_price", 0),
        "generated_at":    forecast.get("generated_at"),
        "age_hours":       forecast.get("age_hours", 0),
        "is_fresh":        forecast.get("is_fresh", False),
        "stats":           forecast.get("stats", {}),
        "quality":         forecast.get("quality", {}),
        "daily_forecasts": forecast.get("forecasts", []),
    }


# ── Model Status ───────────────────────────────────────────────

def get_model_status() -> dict:
    """
    Get status of all Prophet models.
    Used by admin panel AI Models page.
    """
    status = {}

    for symbol in COINS:
        model_path    = get_model_path(symbol)
        meta_path     = get_metadata_path(symbol)

        if not os.path.exists(model_path):
            status[symbol] = {
                "trained": False,
                "status":  "not_trained",
            }
            continue

        metadata = {}
        if os.path.exists(meta_path):
            with open(meta_path) as f:
                metadata = json.load(f)

        age_hours = 0
        if metadata.get("trained_at"):
            trained_at = datetime.fromisoformat(metadata["trained_at"])
            age_hours  = (datetime.utcnow() - trained_at).total_seconds() / 3600

        status[symbol] = {
            "trained":       True,
            "status":        "active",
            "trained_at":    metadata.get("trained_at"),
            "direction":     metadata.get("direction"),
            "change_pct":    metadata.get("change_pct"),
            "mape":          metadata.get("mape"),
            "quality":       metadata.get("quality"),
            "age_hours":     round(age_hours, 1),
            "needs_retrain": age_hours > 168,
        }

    trained_count = sum(1 for s in status.values() if s["trained"])

    return {
        "model":         "Prophet",
        "description":   "Facebook Prophet — additive time series model",
        "status":        "active" if trained_count > 0 else "not_trained",
        "models":        status,
        "trained_count": trained_count,
        "total_coins":   len(COINS),
    }
