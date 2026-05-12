"""
NEXUS Isolation Forest Anomaly Detector
Detects statistically abnormal price and volume events
for all 10 tracked cryptocurrencies.

How it works:
  1. Extracts 15 statistical features from price history
  2. Trains one Isolation Forest model per coin
  3. Scores new data points in real-time
  4. Generates alerts when anomaly score > threshold
  5. Models saved to disk and reloaded on startup

Isolation Forest explanation:
  Trees are built by randomly selecting a feature
  and splitting on a random value between min and max.
  Anomalies require fewer splits to isolate
  (they are "different" from the normal distribution).
  Score closer to 1.0 = more anomalous.
  Score closer to 0.0 = normal.
"""
import os
import numpy as np
import joblib
import logging
from datetime import datetime, timedelta
from typing import Optional
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import RobustScaler

logger = logging.getLogger("nexus.ai.anomaly")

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

# Anomaly score thresholds
# IsolationForest returns negative scores internally
# We convert to 0-1 range
SEVERITY_THRESHOLDS = {
    "low":      0.45,
    "medium":   0.55,
    "high":     0.70,
    "critical": 0.85,
}

# Sensitivity 1→10 maps to a threshold multiplier:
# High sensitivity (10) → lower threshold → more alerts
# Low sensitivity  (1)  → higher threshold → fewer alerts
def _sensitivity_threshold(sensitivity: float) -> float:
    """Return a base threshold adjusted for user sensitivity (1–10)."""
    # At sensitivity=7 (default) multiplier=1.0
    # At sensitivity=1  multiplier≈1.3 (threshold raised → fewer alerts)
    # At sensitivity=10 multiplier≈0.75 (threshold lowered → more alerts)
    clamped = max(1.0, min(10.0, sensitivity))
    return 1.0 - (clamped - 7.0) * 0.03  # ±9% over full range


def get_user_alert_config(user_id: int, db) -> dict:
    """Load alert config for a specific user from the DB."""
    import json
    from models.user import User
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return {"sensitivity": 7.0, "coin_configs": {}, "custom_signals": []}
    sensitivity = float(user.anomaly_sensitivity or 7.0)
    try:
        coin_configs = json.loads(user.coin_alert_config) if user.coin_alert_config else {}
    except Exception:
        coin_configs = {}
    try:
        custom_signals = json.loads(user.custom_signals) if user.custom_signals else []
    except Exception:
        custom_signals = []
    return {
        "sensitivity":    sensitivity,
        "coin_configs":   coin_configs,
        "custom_signals": custom_signals,
    }


def should_alert_user(symbol: str, score: float, severity: str, user_id: int, db) -> bool:
    """
    Check if an anomaly should trigger a notification for this user.
    Applies per-coin config and sensitivity multiplier.
    """
    cfg        = get_user_alert_config(user_id, db)
    coin_cfgs  = cfg["coin_configs"]
    multiplier = _sensitivity_threshold(cfg["sensitivity"])

    coin_rule = coin_cfgs.get(symbol, {})
    if not coin_rule.get("enabled", True):
        return False

    min_score = float(coin_rule.get("min_score", 0.5)) * multiplier
    if score < min_score:
        return False

    severity_rank = {"low": 1, "medium": 2, "high": 3, "critical": 4}
    min_sev_str   = coin_rule.get("severity", "low")
    required_rank = severity_rank.get(min_sev_str, 1)
    actual_rank   = severity_rank.get(severity, 1)
    if actual_rank < required_rank:
        return False

    return True

# IsolationForest hyperparameters
IF_PARAMS = {
    "n_estimators":  200,
    "max_samples":   "auto",
    "contamination": 0.05,   # Expect 5% of data to be anomalous
    "max_features":  1.0,
    "bootstrap":     False,
    "random_state":  42,
    "n_jobs":        -1,     # Use all CPU cores
}


# ── Model Storage ──────────────────────────────────────────────

def get_model_path(symbol: str) -> str:
    return os.path.join(MODELS_DIR, f"isolation_forest_{symbol}.pkl")

def get_scaler_path(symbol: str) -> str:
    return os.path.join(MODELS_DIR, f"scaler_{symbol}.pkl")

def get_metadata_path(symbol: str) -> str:
    return os.path.join(MODELS_DIR, f"metadata_{symbol}.json")


# ── Training ───────────────────────────────────────────────────

def train_model(symbol: str, db) -> dict:
    """
    Train Isolation Forest model for a single coin.

    Process:
      1. Load 90 days of price history
      2. Extract 15 statistical features
      3. Scale features with RobustScaler
         (RobustScaler is better than StandardScaler
          because it handles outliers by using median/IQR)
      4. Fit IsolationForest
      5. Save model, scaler, and metadata to disk

    Returns dict with training results and metrics.
    """
    from ai.features import get_feature_matrix, get_feature_names

    logger.info(f"Training Isolation Forest for {symbol}")

    result = get_feature_matrix(db, symbol, days=90)

    if result is None:
        logger.warning(f"Insufficient data for {symbol} — skipping training")
        return {
            "symbol": symbol,
            "status": "skipped",
            "reason": "Insufficient price history (need 30+ records)",
        }

    X, timestamps = result

    if len(X) < 30:
        return {
            "symbol": symbol,
            "status": "skipped",
            "reason": f"Only {len(X)} samples — need 30+",
        }

    # Scale features
    # RobustScaler uses median and IQR — robust to outliers
    scaler = RobustScaler()
    X_scaled = scaler.fit_transform(X)

    # Train Isolation Forest
    model = IsolationForest(**IF_PARAMS)
    model.fit(X_scaled)

    # Calculate training statistics
    # predict returns: -1 (anomaly) or 1 (normal)
    predictions = model.predict(X_scaled)
    anomaly_count = np.sum(predictions == -1)

    # Get raw scores for distribution analysis
    # score_samples returns negative values (more negative = more anomalous)
    raw_scores = model.score_samples(X_scaled)

    # Save model and scaler
    joblib.dump(model,  get_model_path(symbol))
    joblib.dump(scaler, get_scaler_path(symbol))

    # Save metadata
    import json
    metadata = {
        "symbol":        symbol,
        "trained_at":    datetime.utcnow().isoformat(),
        "n_samples":     len(X),
        "n_features":    X.shape[1],
        "feature_names": get_feature_names(),
        "anomaly_rate":  float(anomaly_count / len(X)),
        "score_mean":    float(np.mean(raw_scores)),
        "score_std":     float(np.std(raw_scores)),
        "score_min":     float(np.min(raw_scores)),
        "score_max":     float(np.max(raw_scores)),
        "if_params":     IF_PARAMS,
    }

    with open(get_metadata_path(symbol), "w") as f:
        json.dump(metadata, f, indent=2)

    logger.info(
        f"Model trained for {symbol}: "
        f"{len(X)} samples, "
        f"{anomaly_count} anomalies detected ({anomaly_count / len(X) * 100:.1f}%)"
    )

    return {
        "symbol":       symbol,
        "status":       "trained",
        "n_samples":    len(X),
        "anomaly_rate": float(anomaly_count / len(X)),
        "trained_at":   datetime.utcnow().isoformat(),
    }


def train_all_models(db) -> dict:
    """
    Train Isolation Forest models for all 10 coins.
    Called by scheduler weekly or on admin request.
    """
    results = {}

    for symbol in COINS:
        try:
            result = train_model(symbol, db)
            results[symbol] = result
        except Exception as e:
            logger.error(f"Training failed for {symbol}: {e}")
            results[symbol] = {"symbol": symbol, "status": "error", "error": str(e)}

    trained = sum(1 for r in results.values() if r.get("status") == "trained")
    skipped = sum(1 for r in results.values() if r.get("status") == "skipped")
    errors  = sum(1 for r in results.values() if r.get("status") == "error")

    logger.info(f"Training complete: {trained} trained, {skipped} skipped, {errors} errors")

    return {
        "total":   len(COINS),
        "trained": trained,
        "skipped": skipped,
        "errors":  errors,
        "results": results,
    }


# ── Scoring ────────────────────────────────────────────────────

def load_model(symbol: str):
    """Load trained model and scaler from disk."""
    model_path  = get_model_path(symbol)
    scaler_path = get_scaler_path(symbol)

    if not os.path.exists(model_path):
        return None, None
    if not os.path.exists(scaler_path):
        return None, None

    model  = joblib.load(model_path)
    scaler = joblib.load(scaler_path)
    return model, scaler


def convert_score(raw_score: float) -> float:
    """
    Convert IsolationForest raw score to 0-1 anomaly score.

    IsolationForest score_samples returns negative values:
      Near 0:    normal (many splits needed)
      Near -0.5: borderline anomaly
      Near -1.0: strong anomaly (few splits needed)

    We convert to 0-1 where 1.0 = most anomalous.
    """
    # Raw scores typically range from -0.7 to 0.1
    # Clip to expected range then normalize
    clipped    = np.clip(raw_score, -0.8, 0.1)
    normalized = (clipped - 0.1) / (-0.8 - 0.1) * (-1) + 1
    return float(np.clip(normalized, 0.0, 1.0))


def get_severity(score: float) -> str:
    """Determine severity level from anomaly score."""
    if score >= SEVERITY_THRESHOLDS["critical"]:
        return "critical"
    elif score >= SEVERITY_THRESHOLDS["high"]:
        return "high"
    elif score >= SEVERITY_THRESHOLDS["medium"]:
        return "medium"
    elif score >= SEVERITY_THRESHOLDS["low"]:
        return "low"
    else:
        return "none"


def score_latest(db, symbol: str) -> Optional[dict]:
    """
    Score the most recent data point for a coin.
    Returns anomaly result or None if model not trained.

    This is called every 15 minutes by the scheduler.
    """
    from ai.features import get_latest_features

    model, scaler = load_model(symbol)

    if model is None:
        return None

    features = get_latest_features(db, symbol)

    if features is None:
        return None

    # Scale features
    features_scaled = scaler.transform(features)

    # Get anomaly score
    raw_score     = model.score_samples(features_scaled)[0]
    anomaly_score = convert_score(raw_score)
    severity      = get_severity(anomaly_score)

    # Get current price for context
    from models.price import CryptoPrice
    from sqlalchemy import desc
    latest_price = db.query(CryptoPrice).filter(
        CryptoPrice.symbol == symbol
    ).order_by(desc(CryptoPrice.timestamp)).first()

    current_price = float(latest_price.price) if latest_price else 0.0

    return {
        "symbol":        symbol,
        "anomaly_score": round(anomaly_score, 4),
        "raw_score":     round(float(raw_score), 6),
        "severity":      severity,
        "is_anomaly":    severity != "none",
        "current_price": current_price,
        "scored_at":     datetime.utcnow().isoformat(),
    }


def generate_alert_description(
    symbol:   str,
    score:    float,
    severity: str,
    db,
) -> str:
    """
    Generate a human-readable description of the anomaly.
    Analyzes which features are most responsible.
    """
    from ai.features import get_price_series

    price_df = get_price_series(db, symbol, days=30)

    if price_df.empty:
        return f"{symbol} anomaly detected. Score: {score:.2f}"

    try:
        price  = price_df["price"]
        volume = price_df["volume"]

        price_change_24h = price.pct_change(24).iloc[-1] * 100 if len(price) > 24 else 0

        vol_current  = volume.iloc[-1]
        vol_20d_mean = volume.iloc[-480:].mean() if len(volume) > 20 else volume.mean()
        vol_ratio    = vol_current / vol_20d_mean if vol_20d_mean > 0 else 1

        parts = []

        if abs(price_change_24h) > 5:
            direction = "surge" if price_change_24h > 0 else "crash"
            parts.append(f"Price {direction} {abs(price_change_24h):.1f}% in 24h")

        if vol_ratio > 2.0:
            parts.append(f"Volume spike +{(vol_ratio - 1) * 100:.0f}% vs 20D avg")
        elif vol_ratio < 0.3:
            parts.append(f"Volume collapse -{(1 - vol_ratio) * 100:.0f}% vs 20D avg")

        if not parts:
            parts.append("Statistical deviation detected across multiple indicators")

        base = " · ".join(parts)
        return f"{base}. Anomaly score: {score:.2f} ({severity.upper()})"

    except Exception:
        return f"{symbol} anomaly detected. Score: {score:.2f} ({severity.upper()})"


# ── Alert Generation ───────────────────────────────────────────

def run_detection(db, symbol: str) -> Optional[dict]:
    """
    Run detection for one coin and create alert if anomaly found.
    This is the main function called by the scheduler.

    Flow:
      1. Score latest data point
      2. If anomaly detected check if similar alert already exists
      3. If new alert create it in database
      4. Return result
    """
    from models.alert import AnomalyAlert

    result = score_latest(db, symbol)

    if result is None:
        return None

    if not result["is_anomaly"]:
        return result

    # Check for recent duplicate alert (within last 2 hours)
    # Prevent spam alerts for the same ongoing event
    two_hours_ago = datetime.utcnow() - timedelta(hours=2)
    recent_alert = db.query(AnomalyAlert).filter(
        AnomalyAlert.coin         == symbol,
        AnomalyAlert.severity     == result["severity"],
        AnomalyAlert.acknowledged == 0,
        AnomalyAlert.created_at   >= two_hours_ago,
    ).first()

    if recent_alert:
        logger.info(f"Updating existing {symbol} alert (score: {result['anomaly_score']:.3f})")
        return result

    # Generate human-readable description
    description = generate_alert_description(
        symbol   = symbol,
        score    = result["anomaly_score"],
        severity = result["severity"],
        db       = db,
    )

    # Create alert in database
    try:
        alert = AnomalyAlert(
            coin         = symbol,
            alert_type   = f"isolation_forest_{result['severity']}",
            score        = result["anomaly_score"],
            severity     = result["severity"],
            description  = description,
            acknowledged = False,
        )
        db.add(alert)
        db.commit()

        logger.info(
            f"ALERT CREATED: {symbol} "
            f"score={result['anomaly_score']:.3f} "
            f"severity={result['severity']}"
        )

        result["alert_created"] = True
        result["description"]   = description

        # Send per-user notifications respecting each user's alert config
        try:
            from models.user import User
            from services import notification_service
            users = db.query(User).filter(User.is_active == True).all()
            for user in users:
                try:
                    if should_alert_user(symbol, result["anomaly_score"], result["severity"], user.id, db):
                        notification_service.create_anomaly_notification(
                            db       = db,
                            user_id  = user.id,
                            coin     = symbol,
                            severity = result["severity"],
                            score    = result["anomaly_score"],
                            details  = description,
                        )
                except Exception:
                    pass
        except Exception as e:
            logger.warning(f"Per-user notification dispatch failed: {e}")

    except Exception as e:
        logger.error(f"Failed to create alert for {symbol}: {e}")
        db.rollback()

    return result


def run_detection_all_coins(db) -> dict:
    """
    Run anomaly detection for all 10 coins.
    Called by scheduler every 15 minutes.
    """
    results      = {}
    alerts_fired = 0

    for symbol in COINS:
        try:
            result = run_detection(db, symbol)
            if result:
                results[symbol] = result
                if result.get("alert_created"):
                    alerts_fired += 1
        except Exception as e:
            logger.error(f"Detection failed for {symbol}: {e}")
            results[symbol] = {"symbol": symbol, "error": str(e)}

    logger.info(
        f"Detection complete: {len(results)} coins scored, "
        f"{alerts_fired} new alerts fired"
    )

    return {
        "coins_scored": len(results),
        "alerts_fired": alerts_fired,
        "results":      results,
        "timestamp":    datetime.utcnow().isoformat(),
    }


# ── Status ─────────────────────────────────────────────────────

def get_model_status() -> dict:
    """
    Get status of all trained models.
    Used by admin panel AI Models page.
    """
    import json

    status = {}

    for symbol in COINS:
        model_path = get_model_path(symbol)
        meta_path  = get_metadata_path(symbol)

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

        model_age_hours = 0
        if metadata.get("trained_at"):
            trained_at      = datetime.fromisoformat(metadata["trained_at"])
            model_age_hours = (datetime.utcnow() - trained_at).total_seconds() / 3600

        status[symbol] = {
            "trained":         True,
            "status":          "active",
            "trained_at":      metadata.get("trained_at"),
            "n_samples":       metadata.get("n_samples"),
            "anomaly_rate":    metadata.get("anomaly_rate"),
            "model_age_hours": round(model_age_hours, 1),
            "needs_retrain":   model_age_hours > 168,  # 1 week old
        }

    trained_count = sum(1 for s in status.values() if s["trained"])

    return {
        "models":        status,
        "trained_count": trained_count,
        "total_coins":   len(COINS),
        "models_dir":    MODELS_DIR,
    }
