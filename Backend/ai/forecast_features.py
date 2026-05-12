"""
NEXUS Forecast Feature Preparation
Prepares price data for Prophet time-series model.

Prophet requires:
  df with columns:
    ds: datetime column (the date)
    y:  numeric column (the value to forecast)

Additional regressors we add:
  volume:        trading volume as external signal
  price_change:  daily price change percentage
  day_of_week:   weekday number (crypto has weekly patterns)
  is_weekend:    binary flag (crypto trades 24/7 but patterns differ)
"""
import pandas as pd
import numpy as np
from sqlalchemy.orm import Session
from models.price import CryptoPrice
from datetime import datetime, timedelta
from typing import Optional, Tuple
import logging

logger = logging.getLogger("nexus.ai.forecast_features")


def get_price_dataframe_for_prophet(
    db:     Session,
    symbol: str,
    days:   int = 90,
) -> Optional[pd.DataFrame]:
    """
    Load price history and format it for Prophet.

    Prophet needs:
      ds: datetime
      y:  price value

    We also add extra regressors:
      volume_norm:   normalized volume (0-1 range)
      price_change:  daily % change

    Returns None if insufficient data.
    """
    cutoff = datetime.utcnow() - timedelta(days=days)

    records = db.query(CryptoPrice).filter(
        CryptoPrice.symbol    == symbol.upper(),
        CryptoPrice.timestamp >= cutoff,
    ).order_by(CryptoPrice.timestamp.asc()).all()

    if len(records) < 30:
        logger.warning(f"{symbol}: insufficient data ({len(records)} records)")
        return None

    # Build dataframe
    df = pd.DataFrame([{
        "ds":     r.timestamp,
        "y":      float(r.price),
        "volume": float(r.volume_24h or 0),
    } for r in records])

    # Clean timestamps — Prophet needs clean dates
    df["ds"] = pd.to_datetime(df["ds"])

    # Remove timezone if present
    if df["ds"].dt.tz is not None:
        df["ds"] = df["ds"].dt.tz_localize(None)

    # Deduplicate — keep last price per day.
    # If fewer than 30 unique days exist, fall back to hourly dedup so that
    # coins with sub-daily data (e.g. MATIC after the POL rename) still train.
    df = df.sort_values("ds")
    df["date_only"] = df["ds"].dt.date
    unique_days = df["date_only"].nunique()
    if unique_days >= 30:
        df = df.drop_duplicates(subset=["date_only"], keep="last")
    else:
        df["hour_slot"] = df["ds"].dt.floor("h")
        df = df.drop_duplicates(subset=["hour_slot"], keep="last")
        df = df.drop(columns=["hour_slot"])
    df = df.drop(columns=["date_only"])
    df = df.reset_index(drop=True)

    # Add extra regressors
    df["volume_norm"] = (
        (df["volume"] - df["volume"].min()) /
        (df["volume"].max() - df["volume"].min() + 1e-8)
    )

    df["price_change"] = df["y"].pct_change().fillna(0)
    df["price_change"] = df["price_change"].clip(-0.5, 0.5)

    df["day_of_week"] = df["ds"].dt.dayofweek
    df["is_weekend"]  = (df["day_of_week"] >= 5).astype(int)

    # Remove outliers that would confuse Prophet
    # Keep prices within 3 standard deviations
    mean = df["y"].mean()
    std  = df["y"].std()
    df   = df[
        (df["y"] >= mean - 3 * std) &
        (df["y"] <= mean + 3 * std)
    ].reset_index(drop=True)

    if len(df) < 20:
        logger.warning(f"{symbol}: too few records after outlier removal")
        return None

    logger.info(f"{symbol}: prepared {len(df)} records for Prophet")
    return df


def get_forecast_stats(
    df:       pd.DataFrame,
    forecast: pd.DataFrame,
    days:     int = 14,
) -> dict:
    """
    Calculate forecast statistics from Prophet output.

    Returns:
      current_price:        latest actual price
      predicted_price_14d:  price predicted 14 days from now
      change_pct:           % change from now to 14 days
      direction:            BULLISH / BEARISH / SIDEWAYS
      confidence_band:      width of confidence interval
      daily_forecasts:      list of day-by-day predictions
    """
    current_price = float(df["y"].iloc[-1])
    future_rows   = forecast[forecast["ds"] > df["ds"].max()]

    if future_rows.empty:
        return {}

    # Day by day predictions
    daily = []
    for _, row in future_rows.head(days).iterrows():
        daily.append({
            "date":      row["ds"].strftime("%Y-%m-%d"),
            "predicted": round(float(row["yhat"]),       2),
            "lower":     round(float(row["yhat_lower"]), 2),
            "upper":     round(float(row["yhat_upper"]), 2),
        })

    if not daily:
        return {}

    final_price = daily[-1]["predicted"]
    change_pct  = (final_price - current_price) / current_price * 100

    # Direction classification
    if change_pct > 3.0:
        direction = "BULLISH"
    elif change_pct < -3.0:
        direction = "BEARISH"
    else:
        direction = "SIDEWAYS"

    # Confidence band (avg width as % of price)
    avg_width = np.mean([
        d["upper"] - d["lower"] for d in daily
    ])
    confidence_pct = avg_width / current_price * 100

    return {
        "current_price":       round(current_price, 2),
        "predicted_price_14d": round(final_price, 2),
        "change_pct":          round(change_pct, 4),
        "direction":           direction,
        "confidence_band_pct": round(confidence_pct, 4),
        "daily_forecasts":     daily,
    }


def validate_forecast_quality(
    df:       pd.DataFrame,
    forecast: pd.DataFrame,
) -> dict:
    """
    Validate forecast quality using in-sample predictions.

    Calculates MAPE (Mean Absolute Percentage Error)
    on historical data to estimate real accuracy.

    MAPE interpretation:
      < 5%:  Excellent
      5-10%: Good
      10-20%: Acceptable
      > 20%: Poor
    """
    # Get predictions for dates that have actual values
    historical = forecast[forecast["ds"].isin(df["ds"])].copy()
    merged = df.merge(historical[["ds", "yhat"]], on="ds", how="inner")

    if len(merged) < 5:
        return {"mape": None, "quality": "insufficient_data"}

    actual    = merged["y"].values
    predicted = merged["yhat"].values

    # MAPE calculation — exclude zero-price rows to avoid division by zero
    nonzero = actual != 0
    if nonzero.sum() < 5:
        return {"mape": None, "quality": "insufficient_data"}
    mape = np.mean(np.abs((actual[nonzero] - predicted[nonzero]) / actual[nonzero])) * 100

    # Directional accuracy
    actual_direction    = np.sign(np.diff(actual))
    predicted_direction = np.sign(np.diff(predicted))
    dir_accuracy = np.mean(actual_direction == predicted_direction) * 100

    quality = (
        "excellent"  if mape < 5  else
        "good"       if mape < 10 else
        "acceptable" if mape < 20 else
        "poor"
    )

    return {
        "mape":                 round(float(mape), 4),
        "directional_accuracy": round(float(dir_accuracy), 2),
        "quality":              quality,
        "sample_size":          len(merged),
    }
