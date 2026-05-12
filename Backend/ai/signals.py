"""
NEXUS AI Signals Fusion Engine

Combines outputs from all 4 AI models into
unified STRONG / MODERATE / WEAK trading signals.

Model weights:
  Isolation Forest (anomaly):  25%
  Prophet (forecast):          35%
  Historical Analogues:        25%
  Technical indicators:        15%

Signal generation runs every 15 minutes
via the scheduler and stores results in DB.

Signal strength thresholds:
  STRONG:   combined score >= 70
  MODERATE: combined score >= 45
  WEAK:     combined score >= 20
  NONE:     combined score < 20
"""
import logging
import numpy as np
from datetime import datetime, timedelta
from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import desc

logger = logging.getLogger("nexus.ai.signals")

COINS = [
    "BTC", "ETH", "BNB", "SOL", "ADA",
    "XRP", "DOGE", "MATIC", "AVAX", "LINK"
]

# Model contribution weights (must sum to 1.0)
WEIGHTS = {
    "anomaly":    0.25,
    "forecast":   0.35,
    "analogues":  0.25,
    "technical":  0.15,
}

# Signal strength thresholds
STRONG_THRESHOLD   = 70
MODERATE_THRESHOLD = 45
WEAK_THRESHOLD     = 20


# ── Individual Model Scorers ───────────────────────────────────

def score_from_anomaly(db: Session, symbol: str) -> dict:
    """
    Convert Isolation Forest anomaly score to signal contribution.

    Logic:
      No anomaly:        neutral signal (score=50)
      Low anomaly:       slight signal (score=55 or 45)
      High anomaly:      strong signal (depends on price direction)
      Critical anomaly:  very strong signal

    Anomaly alone does not tell direction.
    We combine with recent price change to determine direction.
    """
    try:
        from ai.anomaly import score_latest
        from models.price import CryptoPrice

        result = score_latest(db, symbol)
        if result is None:
            return {"score": 50, "direction": "NEUTRAL", "weight": WEIGHTS["anomaly"], "available": False}

        anomaly_score = result.get("anomaly_score", 0)
        severity      = result.get("severity", "none")

        # Get recent price change to determine direction
        records = db.query(CryptoPrice).filter(
            CryptoPrice.symbol == symbol
        ).order_by(desc(CryptoPrice.timestamp)).limit(48).all()

        price_change = 0.0
        if len(records) >= 2:
            latest = float(records[0].price)
            older  = float(records[-1].price)
            price_change = (latest - older) / older * 100 if older > 0 else 0

        # Base score from anomaly severity
        severity_base = {
            "none":     0,
            "low":      20,
            "medium":   40,
            "high":     60,
            "critical": 80,
        }.get(severity, 0)

        # Direction: anomaly + price rising = BULLISH signal
        #            anomaly + price falling = BEARISH signal
        if price_change > 2:
            direction    = "BULLISH"
            signal_score = 50 + severity_base / 2
        elif price_change < -2:
            direction    = "BEARISH"
            signal_score = 50 - severity_base / 2
        else:
            direction    = "NEUTRAL"
            signal_score = 50

        return {
            "score":         round(signal_score, 2),
            "direction":     direction,
            "anomaly_score": round(anomaly_score, 4),
            "severity":      severity,
            "price_change":  round(price_change, 4),
            "weight":        WEIGHTS["anomaly"],
            "available":     True,
        }

    except Exception as e:
        logger.warning(f"Anomaly score failed for {symbol}: {e}")
        return {"score": 50, "direction": "NEUTRAL", "weight": WEIGHTS["anomaly"], "available": False}


def score_from_forecast(symbol: str) -> dict:
    """
    Convert Prophet forecast to signal contribution.

    Logic:
      BULLISH direction + high confidence → strong bullish score
      BEARISH direction + high confidence → strong bearish score
      SIDEWAYS → neutral score

    Score mapping:
      change_pct > 10%:  score=85 BULLISH
      change_pct  5-10%: score=72 BULLISH
      change_pct  2-5%:  score=62 BULLISH
      change_pct  0-2%:  score=52 BULLISH
      change_pct -2-0%:  score=48 BEARISH
      change_pct -5-2%:  score=38 BEARISH
      change_pct -5-10%: score=28 BEARISH
      change_pct < -10%: score=15 BEARISH
    """
    try:
        from ai.forecast import get_forecast

        forecast = get_forecast(symbol)
        if forecast is None:
            return {"score": 50, "direction": "NEUTRAL", "weight": WEIGHTS["forecast"], "available": False}

        stats      = forecast.get("stats", {})
        direction  = stats.get("direction", "SIDEWAYS")
        change_pct = stats.get("change_pct", 0)
        quality    = forecast.get("quality", {})
        mape       = quality.get("mape", 20)

        # Base score from predicted change
        if change_pct > 10:
            base_score = 85
        elif change_pct > 5:
            base_score = 72
        elif change_pct > 2:
            base_score = 62
        elif change_pct > 0:
            base_score = 52
        elif change_pct > -2:
            base_score = 48
        elif change_pct > -5:
            base_score = 38
        elif change_pct > -10:
            base_score = 28
        else:
            base_score = 15

        # Reduce confidence if model is inaccurate
        # MAPE > 20% means poor model — pull score toward neutral
        if mape and mape > 20:
            accuracy_factor = max(0.5, 1 - (mape - 20) / 100)
            base_score = 50 + (base_score - 50) * accuracy_factor

        return {
            "score":      round(base_score, 2),
            "direction":  direction,
            "change_pct": change_pct,
            "mape":       mape,
            "weight":     WEIGHTS["forecast"],
            "available":  True,
        }

    except Exception as e:
        logger.warning(f"Forecast score failed for {symbol}: {e}")
        return {"score": 50, "direction": "NEUTRAL", "weight": WEIGHTS["forecast"], "available": False}


def score_from_analogues(db: Session, symbol: str) -> dict:
    """
    Convert Historical Analogues outcome to signal contribution.

    Logic:
      win_rate_14d > 65% and avg_return > 3%  → strong bullish
      win_rate_14d > 55% and avg_return > 1%  → moderate bullish
      win_rate_14d < 35% and avg_return < -3% → strong bearish
      Otherwise → neutral with slight lean
    """
    try:
        from ai.analogues import find_analogues

        result = find_analogues(db, symbol, n_results=20, min_sim=0.75)

        if result.get("status") != "success":
            return {"score": 50, "direction": "NEUTRAL", "weight": WEIGHTS["analogues"], "available": False}

        stats       = result.get("outcome_stats", {})
        win_rate    = stats.get("win_rate_14d", 50)
        avg_return  = stats.get("avg_return_14d", 0)
        risk_score  = stats.get("risk_score", 5)
        rec         = stats.get("recommendation", "WAIT")

        # Map recommendation + win rate to signal score
        if rec == "EXECUTE" and avg_return > 0:
            base_score = 50 + (win_rate - 50) * 0.8
        elif rec == "AVOID" and avg_return < 0:
            base_score = 50 - (50 - win_rate) * 0.8
        else:
            base_score = 50 + (avg_return * 2)

        # High risk reduces signal strength
        risk_penalty = (risk_score - 5) * 2
        base_score   = base_score - risk_penalty

        base_score = float(np.clip(base_score, 10, 90))

        direction = "BULLISH" if avg_return > 1 else "BEARISH" if avg_return < -1 else "NEUTRAL"

        return {
            "score":       round(base_score, 2),
            "direction":   direction,
            "win_rate":    win_rate,
            "avg_return":  avg_return,
            "risk_score":  risk_score,
            "weight":      WEIGHTS["analogues"],
            "available":   True,
        }

    except Exception as e:
        logger.warning(f"Analogues score failed for {symbol}: {e}")
        return {"score": 50, "direction": "NEUTRAL", "weight": WEIGHTS["analogues"], "available": False}


def score_from_technical(db: Session, symbol: str) -> dict:
    """
    Compute technical indicator signal score.

    Indicators used:
      RSI:   overbought (>70) = bearish, oversold (<30) = bullish
      MACD:  above signal = bullish, below = bearish
      Price vs SMA20: above = bullish, below = bearish
      Volume trend: rising = confirms direction

    Each indicator votes +1 (bullish) or -1 (bearish)
    Final score based on net votes.
    """
    try:
        from models.price import CryptoPrice
        from ai.fingerprint import (
            get_price_series,
            compute_rsi,
            compute_macd,
        )

        df = get_price_series(db, symbol, days=60)
        if df is None or len(df) < 30:
            return {"score": 50, "direction": "NEUTRAL", "weight": WEIGHTS["technical"], "available": False}

        price  = df["price"]
        volume = df["volume"]

        votes = 0
        signals = {}

        # RSI signal
        rsi = compute_rsi(price)
        rsi_val = float(rsi.iloc[-1])
        if rsi_val < 30:
            votes += 2  # Oversold = strong bullish
            signals["rsi"] = f"BULLISH (oversold {rsi_val:.1f})"
        elif rsi_val < 45:
            votes += 1
            signals["rsi"] = f"BULLISH ({rsi_val:.1f})"
        elif rsi_val > 70:
            votes -= 2  # Overbought = strong bearish
            signals["rsi"] = f"BEARISH (overbought {rsi_val:.1f})"
        elif rsi_val > 55:
            votes -= 1
            signals["rsi"] = f"BEARISH ({rsi_val:.1f})"
        else:
            signals["rsi"] = f"NEUTRAL ({rsi_val:.1f})"

        # MACD signal
        macd_line, macd_signal = compute_macd(price)
        if not macd_line.empty and not macd_signal.empty:
            m      = float(macd_line.iloc[-1])
            s      = float(macd_signal.iloc[-1])
            m_prev = float(macd_line.iloc[-2]) if len(macd_line) > 1 else m
            s_prev = float(macd_signal.iloc[-2]) if len(macd_signal) > 1 else s

            # Crossover detection
            if m_prev <= s_prev and m > s:
                votes += 2  # Bullish crossover
                signals["macd"] = "BULLISH (crossover)"
            elif m_prev >= s_prev and m < s:
                votes -= 2  # Bearish crossover
                signals["macd"] = "BEARISH (crossover)"
            elif m > s:
                votes += 1
                signals["macd"] = "BULLISH (above signal)"
            else:
                votes -= 1
                signals["macd"] = "BEARISH (below signal)"

        # Price vs SMA20
        sma20         = price.rolling(window=20, min_periods=10).mean()
        current_price = float(price.iloc[-1])
        sma20_val     = float(sma20.iloc[-1])
        deviation_pct = (current_price - sma20_val) / sma20_val * 100

        if deviation_pct > 3:
            votes += 1
            signals["sma20"] = f"BULLISH (+{deviation_pct:.1f}% above SMA20)"
        elif deviation_pct < -3:
            votes -= 1
            signals["sma20"] = f"BEARISH ({deviation_pct:.1f}% below SMA20)"
        else:
            signals["sma20"] = f"NEUTRAL ({deviation_pct:+.1f}% vs SMA20)"

        # Volume trend
        vol_recent = volume.iloc[-5:].mean()
        vol_older  = volume.iloc[-20:-5].mean() if len(volume) >= 20 else volume.mean()
        vol_change = (vol_recent - vol_older) / vol_older * 100 if vol_older > 0 else 0

        if vol_change > 20:
            if votes > 0:
                votes += 1
                signals["volume"] = f"CONFIRMS bullish (+{vol_change:.0f}% volume)"
            elif votes < 0:
                votes -= 1
                signals["volume"] = f"CONFIRMS bearish (+{vol_change:.0f}% volume)"
        else:
            signals["volume"] = f"NEUTRAL ({vol_change:+.0f}% volume change)"

        # Convert votes to score (range -6 to +6 → 10 to 90)
        max_votes  = 6
        base_score = 50 + (votes / max_votes) * 40
        base_score = float(np.clip(base_score, 10, 90))

        direction = "BULLISH" if votes > 0 else "BEARISH" if votes < 0 else "NEUTRAL"

        return {
            "score":     round(base_score, 2),
            "direction": direction,
            "votes":     votes,
            "rsi":       rsi_val,
            "signals":   signals,
            "weight":    WEIGHTS["technical"],
            "available": True,
        }

    except Exception as e:
        logger.warning(f"Technical score failed for {symbol}: {e}")
        return {"score": 50, "direction": "NEUTRAL", "weight": WEIGHTS["technical"], "available": False}


# ── Fusion Logic ───────────────────────────────────────────────

def fuse_signals(
    anomaly:   dict,
    forecast:  dict,
    analogues: dict,
    technical: dict,
) -> dict:
    """
    Combine all model scores into one unified signal.

    Weighted average of all 4 model scores.
    Models that are unavailable are excluded and
    remaining weights are redistributed proportionally.

    Final score: 0-100
      0-20:   Strong BEARISH
      20-45:  BEARISH
      45-55:  NEUTRAL
      55-80:  BULLISH
      80-100: Strong BULLISH

    Signal strength based on how far from neutral (50):
      |score-50| > 30: STRONG
      |score-50| > 25: MODERATE
      |score-50| > 10: WEAK
      else: NONE
    """
    models = {
        "anomaly":   anomaly,
        "forecast":  forecast,
        "analogues": analogues,
        "technical": technical,
    }

    # Only use available models
    available = {k: v for k, v in models.items() if v.get("available", True)}

    if not available:
        return {
            "combined_score": 50,
            "direction":      "NEUTRAL",
            "strength":       "NONE",
            "confidence":     0,
        }

    # Redistribute weights proportionally
    total_weight = sum(WEIGHTS[k] for k in available)
    adjusted_weights = {
        k: WEIGHTS[k] / total_weight
        for k in available
    }

    # Weighted average score
    combined_score = sum(
        available[k]["score"] * adjusted_weights[k]
        for k in available
    )

    # Direction vote
    direction_votes = {"BULLISH": 0, "BEARISH": 0, "NEUTRAL": 0}
    for k, m in available.items():
        d = m.get("direction", "NEUTRAL")
        w = adjusted_weights[k]
        direction_votes[d] = direction_votes.get(d, 0) + w

    direction = max(direction_votes, key=direction_votes.get)

    # Override direction based on score
    if combined_score >= 55:
        direction = "BULLISH"
    elif combined_score <= 45:
        direction = "BEARISH"
    else:
        direction = "NEUTRAL"

    # Signal strength
    deviation = abs(combined_score - 50)
    if deviation >= 30:
        strength = "STRONG"
    elif deviation >= 25:
        strength = "MODERATE"
    elif deviation >= 10:
        strength = "WEAK"
    else:
        strength = "NONE"

    # Confidence: how many models agree with direction
    n_models   = len(available)
    n_agreeing = sum(
        1 for k, m in available.items()
        if (direction == "BULLISH" and m["score"] > 55) or
           (direction == "BEARISH" and m["score"] < 45) or
           (direction == "NEUTRAL" and 45 <= m["score"] <= 55)
    )
    confidence = round(n_agreeing / n_models * 100, 1) if n_models > 0 else 0

    return {
        "combined_score":   round(float(combined_score), 2),
        "direction":        direction,
        "strength":         strength,
        "confidence":       confidence,
        "models_available": n_models,
        "model_agreement":  n_agreeing,
        "direction_votes":  direction_votes,
    }


# ── Main Signal Generator ──────────────────────────────────────

def generate_signal(db: Session, symbol: str) -> dict:
    """
    Generate a complete AI signal for one coin.
    Called by scheduler every 15 minutes.

    Returns full signal dict ready to store in DB.
    """
    symbol = symbol.upper()

    logger.info(f"Generating signal for {symbol}...")

    # Get scores from each model
    anomaly_score   = score_from_anomaly(db, symbol)
    forecast_score  = score_from_forecast(symbol)
    analogues_score = score_from_analogues(db, symbol)
    technical_score = score_from_technical(db, symbol)

    # Fuse into combined signal
    fusion = fuse_signals(
        anomaly   = anomaly_score,
        forecast  = forecast_score,
        analogues = analogues_score,
        technical = technical_score,
    )

    # Get current price for context
    try:
        from models.price import CryptoPrice
        latest = db.query(CryptoPrice).filter(
            CryptoPrice.symbol == symbol
        ).order_by(desc(CryptoPrice.timestamp)).first()
        current_price = float(latest.price) if latest else 0.0
    except Exception:
        current_price = 0.0

    signal = {
        "symbol":           symbol,
        "current_price":    current_price,
        "combined_score":   fusion["combined_score"],
        "direction":        fusion["direction"],
        "strength":         fusion["strength"],
        "confidence":       fusion["confidence"],
        "models_available": fusion["models_available"],
        "generated_at":     datetime.utcnow().isoformat(),

        # Individual model details
        "model_scores": {
            "anomaly":   anomaly_score,
            "forecast":  forecast_score,
            "analogues": analogues_score,
            "technical": technical_score,
        },

        # Summary for display
        "summary": build_signal_summary(
            symbol     = symbol,
            direction  = fusion["direction"],
            strength   = fusion["strength"],
            score      = fusion["combined_score"],
            confidence = fusion["confidence"],
            anomaly    = anomaly_score,
            forecast   = forecast_score,
        ),
    }

    logger.info(
        f"Signal for {symbol}: "
        f"{fusion['direction']} {fusion['strength']} "
        f"score={fusion['combined_score']:.1f} "
        f"confidence={fusion['confidence']}%"
    )

    return signal


def build_signal_summary(
    symbol:     str,
    direction:  str,
    strength:   str,
    score:      float,
    confidence: float,
    anomaly:    dict,
    forecast:   dict,
) -> str:
    """Build human readable signal summary."""
    parts = []

    if direction == "BULLISH":
        parts.append(f"{symbol} shows {strength.lower()} bullish signal")
    elif direction == "BEARISH":
        parts.append(f"{symbol} shows {strength.lower()} bearish signal")
    else:
        parts.append(f"{symbol} signal is neutral")

    change = forecast.get("change_pct", 0)
    if change and abs(change) > 1:
        parts.append(f"Prophet forecasts {change:+.1f}% in 14 days")

    if anomaly.get("severity") in ["high", "critical"]:
        parts.append(f"Anomaly detected ({anomaly.get('severity')})")

    parts.append(f"Model confidence: {confidence:.0f}%")

    return " · ".join(parts)


def generate_all_signals(db: Session) -> dict:
    """
    Generate signals for all 10 coins.
    Called by scheduler every 15 minutes.
    """
    results      = {}
    strong_count = 0
    mod_count    = 0

    for symbol in COINS:
        try:
            signal = generate_signal(db, symbol)
            results[symbol] = signal

            if signal["strength"] == "STRONG":
                strong_count += 1
            elif signal["strength"] == "MODERATE":
                mod_count += 1

        except Exception as e:
            logger.error(f"Signal generation failed for {symbol}: {e}")
            results[symbol] = {
                "symbol":    symbol,
                "direction": "NEUTRAL",
                "strength":  "NONE",
                "error":     str(e),
            }

    logger.info(
        f"Signals generated: {strong_count} STRONG, "
        f"{mod_count} MODERATE"
    )

    return {
        "signals":      results,
        "strong_count": strong_count,
        "mod_count":    mod_count,
        "generated_at": datetime.utcnow().isoformat(),
    }


def get_latest_signals(db: Session) -> list:
    """
    Get the latest signal for each coin.
    Used by AI Signals page and Dashboard.
    Generates fresh signals each call.
    """
    results = []

    for symbol in COINS:
        try:
            signal = generate_signal(db, symbol)
            results.append(signal)
        except Exception as e:
            results.append({
                "symbol":    symbol,
                "direction": "NEUTRAL",
                "strength":  "NONE",
                "score":     50,
                "error":     str(e),
            })

    # Sort by signal strength then score
    strength_order = {"STRONG": 0, "MODERATE": 1, "WEAK": 2, "NONE": 3}
    results.sort(key=lambda x: (
        strength_order.get(x.get("strength", "NONE"), 3),
        -abs(x.get("combined_score", 50) - 50),
    ))

    return results
