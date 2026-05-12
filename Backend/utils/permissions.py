"""
NEXUS Role Permission System
Defines what each plan tier can access.
"""

# Plan hierarchy
PLAN_LEVELS = {
    "analyst":           1,
    "trader":            2,
    "portfolio_manager": 3,
    "admin":             4,
}

# What each plan can access
PLAN_FEATURES = {
    "analyst": {
        "dashboard":           True,
        "market_hub":          True,
        "sentiment_view":      True,
        "sentiment_filter":    False,
        "anomaly_view":        True,
        "anomaly_acknowledge": False,
        "technical_basic":     True,   # 1D, 1W only
        "technical_full":      False,  # all 8 timeframes
        "ai_signals":          False,
        "trading_terminal":    False,
        "portfolio_view":      True,
        "portfolio_optimize":  False,
        "decision_engine":     False,
        "forecast":            False,
        "reports":             False,
        "audit_trail":         False,
        "email_alerts":        False,
        "sms_alerts":          False,
        "binance_connect":     False,
    },
    "trader": {
        "dashboard":           True,
        "market_hub":          True,
        "sentiment_view":      True,
        "sentiment_filter":    True,
        "anomaly_view":        True,
        "anomaly_acknowledge": True,
        "technical_basic":     True,
        "technical_full":      True,
        "ai_signals":          True,
        "trading_terminal":    True,
        "portfolio_view":      True,
        "portfolio_optimize":  True,
        "decision_engine":     True,
        "forecast":            True,
        "reports":             True,
        "audit_trail":         True,
        "email_alerts":        True,
        "sms_alerts":          True,
        "binance_connect":     True,
    },
    "portfolio_manager": {
        "dashboard":           True,
        "market_hub":          True,
        "sentiment_view":      True,
        "sentiment_filter":    True,
        "anomaly_view":        True,
        "anomaly_acknowledge": True,
        "technical_basic":     True,
        "technical_full":      True,
        "ai_signals":          True,
        "trading_terminal":    True,
        "portfolio_view":      True,
        "portfolio_optimize":  True,
        "decision_engine":     True,
        "forecast":            True,
        "reports":             True,
        "audit_trail":         True,
        "email_alerts":        True,
        "sms_alerts":          True,
        "binance_connect":     True,
    },
    "admin": {
        feature: True
        for feature in [
            "dashboard", "market_hub", "sentiment_view",
            "sentiment_filter", "anomaly_view", "anomaly_acknowledge",
            "technical_basic", "technical_full", "ai_signals",
            "trading_terminal", "portfolio_view", "portfolio_optimize",
            "decision_engine", "forecast", "reports", "audit_trail",
            "email_alerts", "sms_alerts", "binance_connect",
        ]
    },
}


def has_feature(role: str, feature: str) -> bool:
    """Check if a role has access to a feature."""
    plan = PLAN_FEATURES.get(role, PLAN_FEATURES["analyst"])
    return plan.get(feature, False)


def get_plan_name(role: str) -> str:
    names = {
        "analyst":           "Analyst",
        "trader":            "Trader",
        "portfolio_manager": "Portfolio Manager",
        "admin":             "Enterprise",
    }
    return names.get(role, "Analyst")


def get_plan_price(role: str) -> str:
    prices = {
        "analyst":           "Free",
        "trader":            "$29/mo",
        "portfolio_manager": "$99/mo",
        "admin":             "Custom",
    }
    return prices.get(role, "Free")


def get_user_features(role: str) -> dict:
    """Get all feature flags for a role."""
    return PLAN_FEATURES.get(role, PLAN_FEATURES["analyst"])
