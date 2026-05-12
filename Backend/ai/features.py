"""
NEXUS Feature Engineering
Extracts statistical features from price and volume data
for use in Isolation Forest anomaly detection.
"""
import numpy as np
import pandas as pd
from sqlalchemy.orm import Session
from models.price import CryptoPrice
from datetime import datetime, timedelta
from typing import Optional
import logging

logger = logging.getLogger("nexus.ai.features")


def get_price_series(
    db: Session,
    symbol: str,
    days: int = 90
) -> pd.DataFrame:
    """
    Load price history for a symbol into DataFrame.
    Returns: DataFrame with columns [timestamp, price, volume]
    Sorted oldest first.
    """
    cutoff = datetime.utcnow() - timedelta(days=days)

    records = db.query(CryptoPrice).filter(
        CryptoPrice.symbol    == symbol.upper(),
        CryptoPrice.timestamp >= cutoff,
    ).order_by(CryptoPrice.timestamp.asc()).all()

    if len(records) < 10:
        return pd.DataFrame()

    df = pd.DataFrame([{
        "timestamp": r.timestamp,
        "price":     float(r.price),
        "volume":    float(r.volume_24h or 0),
    } for r in records])

    df["timestamp"] = pd.to_datetime(df["timestamp"])
    df = df.set_index("timestamp").sort_index()
    df = df[~df.index.duplicated(keep="last")]

    return df


def _estimate_records_per_day(df: pd.DataFrame) -> float:
    """
    Estimate how many records exist per calendar day.
    Used to convert time-based windows (e.g. 7 days) into row counts.
    """
    if len(df) < 2:
        return 1.0
    span_days = (df.index[-1] - df.index[0]).total_seconds() / 86400
    if span_days < 0.01:
        return float(len(df))
    return len(df) / span_days


def extract_features(
    df: pd.DataFrame,
    symbol: str
) -> Optional[pd.DataFrame]:
    """
    Extract 15 statistical features from price/volume data.
    Windows are scaled to actual record density so the feature
    engineering works correctly regardless of fetch interval.

    Features:
      1.  price_change_1h     — % change over ~1h worth of records
      2.  price_change_4h     — % change over ~4h worth of records
      3.  price_change_24h    — % change over ~24h worth of records
      4.  price_change_7d     — % change over ~7d worth of records
      5.  volume_ratio_24h    — current volume / 20d avg volume
      6.  volume_ratio_7d     — 7d avg volume / 30d avg volume
      7.  volatility_1d       — rolling 1d return std deviation
      8.  volatility_7d       — rolling 7d return std deviation
      9.  volatility_ratio    — short vol / long vol (vol regime)
      10. price_vs_sma20      — % deviation from 20-period SMA
      11. price_vs_sma50      — % deviation from 50-period SMA
      12. price_momentum      — 12-period rate of change
      13. price_acceleration  — change in momentum (2nd derivative)
      14. volume_trend        — volume increasing or decreasing
      15. price_range_ratio   — rolling (high-low)/avg as %
    """
    if df.empty or len(df) < 10:
        return None

    # ── Compute record-based window sizes ────────────────────
    rpd = _estimate_records_per_day(df)   # records per day

    w_1h  = max(1,  round(rpd / 24))     # ~1 hour
    w_4h  = max(1,  round(rpd / 6))      # ~4 hours
    w_1d  = max(2,  round(rpd))          # ~1 day
    w_7d  = max(4,  round(rpd * 7))      # ~7 days
    w_20d = max(6,  round(rpd * 20))     # ~20 days
    w_30d = max(8,  round(rpd * 30))     # ~30 days
    w_12p = max(3,  round(rpd / 2))      # ~12 hours (momentum)

    # Cap windows to available data length
    n = len(df)
    w_1d  = min(w_1d,  n - 1)
    w_7d  = min(w_7d,  n - 1)
    w_20d = min(w_20d, n - 1)
    w_30d = min(w_30d, n - 1)
    w_12p = min(w_12p, n - 1)

    features = pd.DataFrame(index=df.index)
    price  = df["price"]
    volume = df["volume"]

    # ── Price change features ─────────────────────────────────
    features["price_change_1h"]  = price.pct_change(w_1h)  * 100
    features["price_change_4h"]  = price.pct_change(w_4h)  * 100
    features["price_change_24h"] = price.pct_change(w_1d)  * 100
    features["price_change_7d"]  = price.pct_change(w_7d)  * 100

    # ── Volume ratio features ─────────────────────────────────
    vol_20d_avg = volume.rolling(window=w_20d, min_periods=max(2, w_20d // 4)).mean()
    vol_7d_avg  = volume.rolling(window=w_7d,  min_periods=max(2, w_7d  // 4)).mean()
    vol_30d_avg = volume.rolling(window=w_30d, min_periods=max(2, w_30d // 4)).mean()

    features["volume_ratio_24h"] = np.where(
        vol_20d_avg > 0, volume / vol_20d_avg, 1.0
    )
    features["volume_ratio_7d"] = np.where(
        vol_30d_avg > 0, vol_7d_avg / vol_30d_avg, 1.0
    )

    # ── Volatility features ───────────────────────────────────
    returns = price.pct_change()

    features["volatility_1d"] = (
        returns.rolling(window=w_1d, min_periods=max(2, w_1d // 2)).std() * 100
    )
    features["volatility_7d"] = (
        returns.rolling(window=w_7d, min_periods=max(2, w_7d // 4)).std() * 100
    )

    features["volatility_ratio"] = np.where(
        features["volatility_7d"] > 0,
        features["volatility_1d"] / features["volatility_7d"],
        1.0
    )

    # ── Moving average deviation features ────────────────────
    sma20 = price.rolling(window=min(20, n - 1), min_periods=max(2, min(10, n // 4))).mean()
    sma50 = price.rolling(window=min(50, n - 1), min_periods=max(2, min(20, n // 4))).mean()

    features["price_vs_sma20"] = np.where(
        sma20 > 0, (price - sma20) / sma20 * 100, 0.0
    )
    features["price_vs_sma50"] = np.where(
        sma50 > 0, (price - sma50) / sma50 * 100, 0.0
    )

    # ── Momentum features ─────────────────────────────────────
    momentum = price.pct_change(w_12p) * 100
    features["price_momentum"]     = momentum
    features["price_acceleration"] = momentum.diff()

    # ── Volume trend feature ──────────────────────────────────
    vol_short = volume.rolling(window=w_1d, min_periods=max(2, w_1d // 2)).mean()
    vol_long  = volume.rolling(window=w_7d, min_periods=max(2, w_7d  // 4)).mean()

    features["volume_trend"] = np.where(
        vol_long > 0, (vol_short - vol_long) / vol_long * 100, 0.0
    )

    # ── Price range ratio ─────────────────────────────────────
    rolling_high = price.rolling(window=w_1d, min_periods=max(2, w_1d // 2)).max()
    rolling_low  = price.rolling(window=w_1d, min_periods=max(2, w_1d // 2)).min()
    rolling_avg  = price.rolling(window=w_1d, min_periods=max(2, w_1d // 2)).mean()

    features["price_range_ratio"] = np.where(
        rolling_avg > 0,
        (rolling_high - rolling_low) / rolling_avg * 100,
        0.0
    )

    # ── Clean up ──────────────────────────────────────────────
    features = features.replace([np.inf, -np.inf], np.nan)
    features = features.ffill().dropna()

    if len(features) < 5:
        return None

    # Clip extreme outliers to prevent model distortion
    for col in features.columns:
        q01 = features[col].quantile(0.01)
        q99 = features[col].quantile(0.99)
        features[col] = features[col].clip(q01, q99)

    return features


def get_latest_features(
    db: Session,
    symbol: str,
    days: int = 90
) -> Optional[np.ndarray]:
    """
    Get the most recent feature vector for a symbol.
    Used for real-time anomaly scoring.
    Returns numpy array of shape (1, 15) or None.
    """
    price_df = get_price_series(db, symbol, days)
    if price_df.empty:
        return None

    features_df = extract_features(price_df, symbol)
    if features_df is None or features_df.empty:
        return None

    return features_df.iloc[[-1]].values


def get_feature_names() -> list:
    """Return list of feature names in order."""
    return [
        "price_change_1h",
        "price_change_4h",
        "price_change_24h",
        "price_change_7d",
        "volume_ratio_24h",
        "volume_ratio_7d",
        "volatility_1d",
        "volatility_7d",
        "volatility_ratio",
        "price_vs_sma20",
        "price_vs_sma50",
        "price_momentum",
        "price_acceleration",
        "volume_trend",
        "price_range_ratio",
    ]


def get_feature_matrix(
    db: Session,
    symbol: str,
    days: int = 90
) -> Optional[tuple]:
    """
    Get full feature matrix for training.
    Returns tuple of (numpy array of shape (n_samples, 15), list of timestamps).
    """
    price_df = get_price_series(db, symbol, days)
    if price_df.empty:
        return None

    features_df = extract_features(price_df, symbol)
    if features_df is None or features_df.empty:
        return None

    return features_df.values, features_df.index.tolist()
