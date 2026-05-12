"""
NEXUS Market Fingerprint Extractor

A market fingerprint is a fixed-length numerical vector
that captures the complete market state at one moment.

Fingerprint components (18 features total):

PRICE POSITION (4 features):
  1. price_vs_sma7:   % above/below 7-day moving average
  2. price_vs_sma20:  % above/below 20-day moving average
  3. price_vs_sma50:  % above/below 50-day moving average
  4. price_percentile_90d: where price sits in 90-day range (0=low, 1=high)

MOMENTUM (4 features):
  5. return_1d:   1-day price return %
  6. return_3d:   3-day price return %
  7. return_7d:   7-day price return %
  8. return_14d:  14-day price return %

VOLATILITY (3 features):
  9.  volatility_7d:   7-day rolling volatility
  10. volatility_30d:  30-day rolling volatility
  11. volatility_ratio: short vol / long vol

VOLUME (3 features):
  12. volume_vs_7d_avg:  current volume / 7-day avg volume
  13. volume_vs_30d_avg: current volume / 30-day avg volume
  14. volume_trend:      is volume increasing or decreasing

TECHNICAL INDICATORS (2 features):
  15. rsi_14:        RSI value (0-100 normalized to 0-1)
  16. macd_signal:   is MACD above or below signal line (1 or -1)

MARKET PHASE (2 features):
  17. trend_strength: how strong is the current trend
  18. days_since_high: how many days since 90-day high (normalized)
"""
import numpy as np
import pandas as pd
from sqlalchemy.orm import Session
from models.price import CryptoPrice
from datetime import datetime, timedelta
from typing import Optional, List, Tuple
import logging

logger = logging.getLogger("nexus.ai.fingerprint")

FINGERPRINT_SIZE = 18


def get_price_series(
    db:     Session,
    symbol: str,
    days:   int = 120,
) -> Optional[pd.DataFrame]:
    """
    Load price history for fingerprint extraction.
    Needs extra days for rolling calculations.
    """
    cutoff = datetime.utcnow() - timedelta(days=days)

    records = db.query(CryptoPrice).filter(
        CryptoPrice.symbol    == symbol.upper(),
        CryptoPrice.timestamp >= cutoff,
    ).order_by(CryptoPrice.timestamp.asc()).all()

    if len(records) < 30:
        return None

    df = pd.DataFrame([{
        "timestamp": r.timestamp,
        "price":     float(r.price),
        "volume":    float(r.volume_24h or 0),
    } for r in records])

    df["timestamp"] = pd.to_datetime(df["timestamp"])
    df["date"]      = df["timestamp"].dt.date
    df = df.sort_values("timestamp")
    df = df.drop_duplicates(subset=["date"], keep="last")
    df = df.set_index("date")
    df = df.sort_index()

    return df


def compute_rsi(prices: pd.Series, period: int = 14) -> pd.Series:
    """Compute RSI from price series."""
    delta = prices.diff()
    gain  = delta.clip(lower=0)
    loss  = -delta.clip(upper=0)

    avg_gain = gain.ewm(com=period - 1, min_periods=period).mean()
    avg_loss = loss.ewm(com=period - 1, min_periods=period).mean()

    rs  = avg_gain / avg_loss.replace(0, 1e-8)
    rsi = 100 - (100 / (1 + rs))
    return rsi


def compute_macd(prices: pd.Series) -> Tuple[pd.Series, pd.Series]:
    """Compute MACD line and signal line."""
    ema12  = prices.ewm(span=12, min_periods=12).mean()
    ema26  = prices.ewm(span=26, min_periods=26).mean()
    macd   = ema12 - ema26
    signal = macd.ewm(span=9, min_periods=9).mean()
    return macd, signal


def extract_fingerprint(
    df:  pd.DataFrame,
    idx: int = -1,
) -> Optional[np.ndarray]:
    """
    Extract an 18-feature fingerprint vector
    from a price DataFrame at a specific row index.

    idx = -1 means the most recent row (current state).
    idx = -30 means 30 rows ago (historical state).

    Returns numpy array of shape (18,) or None.
    """
    price  = df["price"]
    volume = df["volume"]

    # Need at least 50 rows for all calculations
    if len(df) < 50:
        return None

    # ── SMA calculations ──────────────────────────────────────
    sma7  = price.rolling(window=7,  min_periods=5).mean()
    sma20 = price.rolling(window=20, min_periods=10).mean()
    sma50 = price.rolling(window=50, min_periods=30).mean()

    p   = float(price.iloc[idx])
    s7  = float(sma7.iloc[idx])
    s20 = float(sma20.iloc[idx])
    s50 = float(sma50.iloc[idx])

    # Features 1-3: price vs moving averages
    f1 = (p - s7)  / s7  * 100 if s7  > 0 else 0.0
    f2 = (p - s20) / s20 * 100 if s20 > 0 else 0.0
    f3 = (p - s50) / s50 * 100 if s50 > 0 else 0.0

    # Feature 4: where does price sit in 90-day range
    window_prices = price.iloc[max(0, idx - 90):idx + 1 if idx != -1 else len(price)]
    p_min   = float(window_prices.min())
    p_max   = float(window_prices.max())
    p_range = p_max - p_min
    f4 = (p - p_min) / p_range if p_range > 0 else 0.5

    # ── Momentum calculations ─────────────────────────────────
    def safe_return(series, i, period):
        pos  = i if i >= 0 else len(series) + i
        prev = pos - period
        if prev < 0:
            return 0.0
        p0 = float(series.iloc[prev])
        p1 = float(series.iloc[pos])
        return (p1 - p0) / p0 * 100 if p0 > 0 else 0.0

    f5 = safe_return(price, idx, 1)
    f6 = safe_return(price, idx, 3)
    f7 = safe_return(price, idx, 7)
    f8 = safe_return(price, idx, 14)

    # ── Volatility calculations ───────────────────────────────
    returns = price.pct_change()

    vol7  = returns.rolling(window=7,  min_periods=5).std()
    vol30 = returns.rolling(window=30, min_periods=20).std()

    v7  = float(vol7.iloc[idx])  * 100
    v30 = float(vol30.iloc[idx]) * 100

    f9  = v7
    f10 = v30
    f11 = v7 / v30 if v30 > 0 else 1.0

    # ── Volume calculations ───────────────────────────────────
    vol7_avg  = volume.rolling(window=7,  min_periods=3).mean()
    vol30_avg = volume.rolling(window=30, min_periods=10).mean()

    curr_vol = float(volume.iloc[idx])
    v7a      = float(vol7_avg.iloc[idx])
    v30a     = float(vol30_avg.iloc[idx])

    f12 = curr_vol / v7a  if v7a  > 0 else 1.0
    f13 = curr_vol / v30a if v30a > 0 else 1.0

    # Volume trend: is volume increasing?
    vol_diff = volume.diff()
    vol_pos  = (vol_diff.iloc[max(idx - 5, 0):idx] > 0).sum()
    f14 = float(vol_pos) / 5.0

    # ── Technical indicators ──────────────────────────────────
    rsi = compute_rsi(price)
    f15 = float(rsi.iloc[idx]) / 100.0  # Normalize to 0-1

    macd_line, macd_signal = compute_macd(price)
    f16 = 1.0 if float(macd_line.iloc[idx]) > float(macd_signal.iloc[idx]) else -1.0

    # ── Market phase ──────────────────────────────────────────
    # Trend strength: slope of linear regression on last 14 days
    pos   = idx if idx >= 0 else len(price) + idx
    start = max(0, pos - 14)
    segment = price.iloc[start:pos + 1].values

    if len(segment) >= 5:
        x         = np.arange(len(segment))
        slope     = np.polyfit(x, segment, 1)[0]
        trend_pct = slope / float(segment[0]) * 100 if segment[0] > 0 else 0
        f17 = float(np.clip(trend_pct, -5, 5) / 5.0)
    else:
        f17 = 0.0

    # Days since 90-day high (normalized)
    window_90  = price.iloc[max(0, pos - 90):pos + 1]
    high_idx   = window_90.idxmax()
    high_pos   = window_90.index.get_loc(high_idx)
    days_since = len(window_90) - high_pos - 1
    f18 = min(days_since / 90.0, 1.0)

    # Assemble fingerprint
    fp = np.array([
        f1, f2, f3, f4,
        f5, f6, f7, f8,
        f9, f10, f11,
        f12, f13, f14,
        f15, f16,
        f17, f18,
    ], dtype=np.float32)

    # Replace NaN or inf with 0
    fp = np.nan_to_num(fp, nan=0.0, posinf=2.0, neginf=-2.0)

    return fp


def get_current_fingerprint(
    db:     Session,
    symbol: str,
) -> Optional[np.ndarray]:
    """
    Get the fingerprint for the most recent market state.
    This is the "query" we search history for.
    """
    df = get_price_series(db, symbol, days=120)
    if df is None:
        return None
    return extract_fingerprint(df, idx=-1)


def get_historical_fingerprints(
    db:     Session,
    symbol: str,
    days:   int = 90,
) -> Optional[Tuple[List[np.ndarray], List[dict]]]:
    """
    Extract fingerprints for every day in history.
    Returns parallel lists of fingerprints and metadata.

    metadata contains:
      date:            the date of this fingerprint
      price:           price at this moment
      price_7d_later:  price 7 days later (outcome)
      price_14d_later: price 14 days later (outcome)
      price_30d_later: price 30 days later (outcome)
    """
    df = get_price_series(db, symbol, days=days + 60)
    if df is None or len(df) < 60:
        return None

    price = df["price"]
    dates = list(df.index)
    n     = len(df)

    fingerprints = []
    metadata     = []

    # Extract fingerprint at each historical point.
    # Skip last 14 rows (no outcome data yet).
    for i in range(50, n - 14):
        fp = extract_fingerprint(df, idx=i)
        if fp is None:
            continue

        current_price = float(price.iloc[i])

        p7  = float(price.iloc[min(i + 7,  n - 1)])
        p14 = float(price.iloc[min(i + 14, n - 1)])
        p30 = float(price.iloc[min(i + 30, n - 1)]) if i + 30 < n else None

        return_7d  = (p7  - current_price) / current_price * 100
        return_14d = (p14 - current_price) / current_price * 100
        return_30d = (p30 - current_price) / current_price * 100 if p30 else None

        fingerprints.append(fp)
        metadata.append({
            "date":           str(dates[i]),
            "price":          round(current_price, 2),
            "return_7d":      round(return_7d,  4),
            "return_14d":     round(return_14d, 4),
            "return_30d":     round(return_30d, 4) if return_30d is not None else None,
            "price_7d_later":  round(p7,  2),
            "price_14d_later": round(p14, 2),
        })

    if not fingerprints:
        return None

    return fingerprints, metadata
