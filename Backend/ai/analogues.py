"""
NEXUS Historical Analogues Engine

When a user considers a trade the engine:
  1. Extracts the current market fingerprint
  2. Compares it to every historical moment
  3. Finds the 25 most similar past situations
  4. For each match: what was the outcome?
  5. Aggregates outcomes into a recommendation

Similarity is measured using cosine similarity
which captures the shape of the market state
rather than absolute price levels.

This makes it scale-invariant — a BTC fingerprint
from when it was $10,000 can match one from $80,000
if the market structure was similar.
"""
import numpy as np
import logging
from datetime import datetime
from typing import Optional, List
from sqlalchemy.orm import Session
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.preprocessing import StandardScaler

logger = logging.getLogger("nexus.ai.analogues")

COINS = [
    "BTC", "ETH", "BNB", "SOL", "ADA",
    "XRP", "DOGE", "MATIC", "AVAX", "LINK"
]

TOP_N_MATCHES = 50


def find_analogues(
    db:        Session,
    symbol:    str,
    n_results: int   = TOP_N_MATCHES,
    min_sim:   float = 0.65,
) -> Optional[dict]:
    """
    Find historical market situations similar to NOW.

    Process:
      1. Extract current fingerprint (query vector)
      2. Extract all historical fingerprints (database)
      3. Compute cosine similarity for each pair
      4. Return top N matches sorted by similarity
      5. Compute outcome statistics

    Parameters:
      symbol:    Coin to analyze
      n_results: How many matches to return
      min_sim:   Minimum similarity threshold (0-1)

    Returns dict with matches and statistics.
    """
    from ai.fingerprint import (
        get_current_fingerprint,
        get_historical_fingerprints,
    )

    symbol = symbol.upper()

    # Get current market state
    current_fp = get_current_fingerprint(db, symbol)
    if current_fp is None:
        return {
            "status":  "error",
            "message": f"Insufficient price data for {symbol}",
        }

    # Get all historical fingerprints — use all available history up to 180 days
    result = get_historical_fingerprints(db, symbol, days=180)
    if result is None:
        return {
            "status":  "error",
            "message": "Not enough historical data. Need 60+ days of prices.",
        }

    historical_fps, metadata = result

    if len(historical_fps) < 10:
        return {
            "status":  "error",
            "message": f"Only {len(historical_fps)} historical points. Need 10+.",
        }

    # Convert to matrix
    H = np.array(historical_fps)   # shape: (n_historical, 18)
    q = current_fp.reshape(1, -1)  # shape: (1, 18)

    # Normalize using L2 normalization — more stable than StandardScaler for cosine similarity
    # when the number of samples is small
    from sklearn.preprocessing import normalize

    H_norm = normalize(H, norm='l2')
    q_norm = normalize(q, norm='l2')

    # Compute cosine similarity — result shape: (1, n_historical)
    similarities = cosine_similarity(q_norm, H_norm)[0]

    # Sort by similarity descending
    sorted_idx = np.argsort(similarities)[::-1]

    # Take top N — no hard threshold; return best available matches
    # Only skip if similarity is very negative (opposite market state)
    matches = []
    for idx in sorted_idx:
        sim = float(similarities[idx])
        if len(matches) >= n_results:
            break
        # Skip only strongly anti-correlated states
        if sim < -0.5:
            break

        meta = metadata[idx]
        matches.append({
            "rank":       len(matches) + 1,
            "similarity": round(sim, 4),
            "date":       meta["date"],
            "price":      meta["price"],
            "return_7d":  meta["return_7d"],
            "return_14d": meta["return_14d"],
            "return_30d": meta.get("return_30d"),
        })

    if not matches:
        return {
            "status":  "no_matches",
            "message": "No historical situations found. Try expanding the date range.",
        }

    # Compute outcome statistics
    stats = compute_outcome_stats(matches)

    return {
        "status":         "success",
        "symbol":         symbol,
        "matches_found":  len(matches),
        "top_similarity": round(matches[0]["similarity"], 4) if matches else 0,
        "avg_similarity": round(float(np.mean([m["similarity"] for m in matches])), 4),
        "matches":        matches,
        "outcome_stats":  stats,
        "analyzed_at":    datetime.utcnow().isoformat(),
    }


def compute_outcome_stats(matches: List[dict]) -> dict:
    """
    Aggregate outcomes from all historical matches.

    Computes:
      win_rate_7d:    % of times price was higher 7 days later
      win_rate_14d:   % of times price was higher 14 days later
      avg_return_7d:  average return 7 days after this fingerprint
      avg_return_14d: average return 14 days after this fingerprint
      best_case:      95th percentile return
      worst_case:     5th percentile return
      risk_score:     1-10 based on variance of outcomes
      recommendation: EXECUTE / WAIT / AVOID
    """
    n = len(matches)
    if n == 0:
        return {}

    r7d  = [m["return_7d"]  for m in matches if m.get("return_7d")  is not None]
    r14d = [m["return_14d"] for m in matches if m.get("return_14d") is not None]

    arr7d  = np.array(r7d)
    arr14d = np.array(r14d)

    # Win rates
    win_rate_7d  = float(np.mean(arr7d  > 0)) * 100 if len(arr7d)  > 0 else 0
    win_rate_14d = float(np.mean(arr14d > 0)) * 100 if len(arr14d) > 0 else 0

    # Average returns
    avg_7d  = float(np.mean(arr7d))  if len(arr7d)  > 0 else 0
    avg_14d = float(np.mean(arr14d)) if len(arr14d) > 0 else 0

    # Percentile outcomes
    best_case  = float(np.percentile(arr14d, 95)) if len(arr14d) > 0 else 0
    worst_case = float(np.percentile(arr14d,  5)) if len(arr14d) > 0 else 0

    # Risk score 1-10 based on outcome variance — high variance = unpredictable = high risk
    variance   = float(np.std(arr14d)) if len(arr14d) > 1 else 0
    risk_score = min(10, max(1, round(variance / 3, 1)))

    # Recommendation based on win rate and average return
    if win_rate_14d >= 65 and avg_14d > 3.0:
        recommendation = "EXECUTE"
        rec_reason     = f"Strong historical precedent: {win_rate_14d:.0f}% win rate, +{avg_14d:.1f}% avg return"
        rec_color      = "green"
    elif win_rate_14d <= 35 or avg_14d < -3.0:
        recommendation = "AVOID"
        rec_reason     = f"Poor historical precedent: {win_rate_14d:.0f}% win rate, {avg_14d:.1f}% avg return"
        rec_color      = "red"
    else:
        recommendation = "WAIT"
        rec_reason     = f"Mixed historical signals: {win_rate_14d:.0f}% win rate, {avg_14d:.1f}% avg return"
        rec_color      = "amber"

    # Outcome distribution
    distribution = {
        "very_bullish": int(np.sum(arr14d > 10)),
        "bullish":      int(np.sum((arr14d > 3)   & (arr14d <= 10))),
        "neutral":      int(np.sum((arr14d >= -3)  & (arr14d <= 3))),
        "bearish":      int(np.sum((arr14d >= -10) & (arr14d < -3))),
        "very_bearish": int(np.sum(arr14d < -10)),
    }

    return {
        "n_matches":         n,
        "win_rate_7d":       round(win_rate_7d,  2),
        "win_rate_14d":      round(win_rate_14d, 2),
        "avg_return_7d":     round(avg_7d,  4),
        "avg_return_14d":    round(avg_14d, 4),
        "median_return_14d": round(float(np.median(arr14d)), 4) if len(arr14d) > 0 else 0,
        "best_case":         round(best_case,  4),
        "worst_case":        round(worst_case, 4),
        "risk_score":        risk_score,
        "recommendation":    recommendation,
        "rec_reason":        rec_reason,
        "rec_color":         rec_color,
        "distribution":      distribution,
    }


def analyze_trade(
    db:          Session,
    symbol:      str,
    side:        str,
    quantity:    float,
    entry_price: Optional[float] = None,
) -> dict:
    """
    Analyze a specific trade proposal using historical analogues.

    This is the main function called from the Decision Engine page.

    Parameters:
      symbol:      Coin to trade (BTC, ETH, etc.)
      side:        BUY or SELL
      quantity:    How many units
      entry_price: Price to enter at (optional, uses current if None)

    Returns complete analysis including:
      - Historical analogues found
      - Win rate and outcome statistics
      - Risk score
      - Recommendation (EXECUTE / WAIT / AVOID)
      - Trade context (what conditions exist right now)
    """
    from models.price import CryptoPrice
    from sqlalchemy import desc

    symbol = symbol.upper()
    side   = side.upper()

    if side not in ["BUY", "SELL"]:
        return {
            "status":  "error",
            "message": "Side must be BUY or SELL",
        }

    # Get current price if not provided
    if entry_price is None:
        latest = db.query(CryptoPrice).filter(
            CryptoPrice.symbol == symbol
        ).order_by(desc(CryptoPrice.timestamp)).first()

        entry_price = float(latest.price) if latest else 0.0

    # Run analogue search
    analogues = find_analogues(db, symbol)

    if analogues.get("status") != "success":
        return analogues

    stats   = analogues.get("outcome_stats", {})
    avg_14d = stats.get("avg_return_14d", 0)
    rec     = stats.get("recommendation", "WAIT")

    # Adjust recommendation based on trade side:
    # EXECUTE + BUY + avg positive  → good
    # EXECUTE + SELL + avg positive → price likely rising, bad time to sell
    # AVOID   + SELL + avg negative → price likely falling, good time to sell
    if side == "SELL":
        if rec == "EXECUTE" and avg_14d > 0:
            rec = "WAIT"
            stats["rec_reason"] = (
                "Historical data suggests price may rise. "
                "Consider waiting before selling."
            )
            stats["rec_color"] = "amber"
        elif rec == "AVOID" and avg_14d < 0:
            rec = "EXECUTE"
            stats["rec_reason"] = (
                "Historical data suggests price may fall. "
                "Selling now may be wise."
            )
            stats["rec_color"] = "green"
        stats["recommendation"] = rec

    # Get current market context
    context = get_market_context(db, symbol)

    # Calculate potential outcomes in USD
    trade_value  = quantity * entry_price
    outcomes_usd = {}
    if trade_value > 0:
        outcomes_usd = {
            "trade_value": round(trade_value, 2),
            "best_case":   round(trade_value * (1 + stats.get("best_case",  0) / 100), 2),
            "expected":    round(trade_value * (1 + avg_14d / 100), 2),
            "worst_case":  round(trade_value * (1 + stats.get("worst_case", 0) / 100), 2),
        }

    n_matches = analogues.get("matches_found", 0)
    if n_matches < 10:
        reliability      = "LOW"
        reliability_note = f"Based on {n_matches} historical matches. Small sample — treat with caution."
    elif n_matches < 20:
        reliability      = "MEDIUM"
        reliability_note = f"Based on {n_matches} historical matches. Moderate sample size."
    else:
        reliability      = "HIGH"
        reliability_note = f"Based on {n_matches} historical matches. Good sample size."

    return {
        "status":              "success",
        "symbol":              symbol,
        "side":                side,
        "quantity":            quantity,
        "entry_price":         entry_price,
        "trade_value":         round(trade_value, 2),
        "outcomes_usd":        outcomes_usd,
        "analogues":           analogues,
        "outcome_stats":       stats,
        "market_context":      context,
        "reliability":         reliability,
        "reliability_note":    reliability_note,
        "sample_size_warning": n_matches < 15,
        "analyzed_at":         datetime.utcnow().isoformat(),
    }


def get_market_context(db: Session, symbol: str) -> dict:
    """
    Get current market conditions for context display.
    Pulls from anomaly detection and price data.
    """
    context = {}

    try:
        from models.alert import AnomalyAlert
        from models.price import CryptoPrice
        from sqlalchemy import desc
        from datetime import timedelta

        # Recent unacknowledged anomaly alerts
        recent_alerts = db.query(AnomalyAlert).filter(
            AnomalyAlert.coin         == symbol,
            AnomalyAlert.acknowledged == False,
        ).order_by(desc(AnomalyAlert.created_at)).limit(3).all()

        context["active_alerts"]  = len(recent_alerts)
        context["alert_severity"] = recent_alerts[0].severity if recent_alerts else None

        # Current price
        latest = db.query(CryptoPrice).filter(
            CryptoPrice.symbol == symbol
        ).order_by(desc(CryptoPrice.timestamp)).first()

        if latest:
            context["current_price"] = float(latest.price)

        # 24h price change
        day_ago = db.query(CryptoPrice).filter(
            CryptoPrice.symbol    == symbol,
            CryptoPrice.timestamp <= datetime.utcnow() - timedelta(hours=23),
        ).order_by(desc(CryptoPrice.timestamp)).first()

        if latest and day_ago:
            change = (float(latest.price) - float(day_ago.price)) / float(day_ago.price) * 100
            context["change_24h"] = round(change, 4)

    except Exception as e:
        logger.warning(f"Could not get market context for {symbol}: {e}")

    return context


def get_decision_summary(db: Session, symbol: str) -> dict:
    """
    Get a quick summary for the dashboard.
    Runs analogues search and returns key stats only.
    """
    result = find_analogues(db, symbol, n_results=20)

    if result.get("status") != "success":
        return {
            "symbol":         symbol,
            "status":         "unavailable",
            "recommendation": "WAIT",
        }

    stats = result.get("outcome_stats", {})

    return {
        "symbol":         symbol,
        "status":         "active",
        "matches_found":  result.get("matches_found", 0),
        "win_rate_14d":   stats.get("win_rate_14d",   0),
        "avg_return_14d": stats.get("avg_return_14d", 0),
        "risk_score":     stats.get("risk_score",     5),
        "recommendation": stats.get("recommendation", "WAIT"),
        "rec_color":      stats.get("rec_color",      "amber"),
    }
