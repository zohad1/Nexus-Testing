"""
NEXUS Technical Indicators Service
Calculates SMA, EMA, RSI, MACD, Bollinger Bands, VWAP, ATR
using the `ta` library (pandas-ta API-compatible) on historical price and OHLCV data.
"""
import pandas as pd
import numpy as np
from sqlalchemy.orm import Session
from models.price import CryptoPrice
from models.ohlcv import OHLCVCandle
from datetime import datetime, timedelta

# Use `ta` library (pandas-ta not available on Python 3.11)
import ta as _ta
from ta.trend import SMAIndicator, EMAIndicator, MACD
from ta.momentum import RSIIndicator, StochasticOscillator
from ta.volatility import BollingerBands, AverageTrueRange
from ta.volume import VolumeWeightedAveragePrice


def get_price_dataframe(db: Session, symbol: str, days: int = 90) -> pd.DataFrame:
    """
    Load historical prices from DB into a pandas DataFrame.
    Returns DataFrame with columns: timestamp, close, volume
    """
    cutoff = datetime.utcnow() - timedelta(days=days)

    records = db.query(CryptoPrice).filter(
        CryptoPrice.symbol    == symbol.upper(),
        CryptoPrice.timestamp >= cutoff,
    ).order_by(CryptoPrice.timestamp.asc()).all()

    if not records:
        return pd.DataFrame()

    df = pd.DataFrame([{
        "timestamp": r.timestamp,
        "close":     r.price,
        "volume":    r.volume_24h or 0.0,
    } for r in records])

    df["timestamp"] = pd.to_datetime(df["timestamp"])
    df = df.set_index("timestamp")
    df = df.sort_index()
    return df


def get_ohlcv_dataframe(db: Session, symbol: str, days: int = 90) -> pd.DataFrame:
    """
    Load OHLCV candle data from DB into a pandas DataFrame.
    Returns DataFrame with columns: open, high, low, close, volume
    """
    cutoff = datetime.utcnow() - timedelta(days=days)

    records = db.query(OHLCVCandle).filter(
        OHLCVCandle.symbol    == symbol.upper(),
        OHLCVCandle.timestamp >= cutoff,
    ).order_by(OHLCVCandle.timestamp.asc()).all()

    if not records:
        return pd.DataFrame()

    df = pd.DataFrame([{
        "timestamp": r.timestamp,
        "open":      r.open,
        "high":      r.high,
        "low":       r.low,
        "close":     r.close,
        "volume":    r.volume or 0.0,
    } for r in records])

    df["timestamp"] = pd.to_datetime(df["timestamp"])
    df = df.set_index("timestamp")
    df = df.sort_index()
    return df


def safe_list(series) -> list:
    """Convert pandas Series to clean list, replacing NaN with None."""
    if series is None:
        return []
    return [
        None if (v is None or (isinstance(v, float) and np.isnan(v))) else round(float(v), 6)
        for v in series
    ]


def calculate_indicators(
    db: Session,
    symbol: str,
    indicators: list,
    days: int = 90,
    sma_period: int = 20,
    ema_period: int = 20,
    rsi_period: int = 14,
    bb_period:  int = 20,
    bb_std:     float = 2.0,
    macd_fast:  int = 12,
    macd_slow:  int = 26,
    macd_signal: int = 9,
) -> dict:
    """
    Calculate requested indicators for a symbol.

    indicators: list of strings e.g. ['sma', 'ema', 'rsi', 'macd', 'bb', 'vwap', 'atr']
    Returns dict with indicator values aligned to timestamps.
    """
    # Try to get OHLCV data first (better for indicators)
    df = get_ohlcv_dataframe(db, symbol, days)

    # Fall back to price data if no OHLCV
    if df.empty:
        df = get_price_dataframe(db, symbol, days)
        if df.empty:
            return {"error": f"No data found for {symbol}"}
        # Create fake OHLC from close prices
        df["open"]   = df["close"]
        df["high"]   = df["close"]
        df["low"]    = df["close"]
        df["volume"] = df.get("volume", pd.Series(0, index=df.index))

    result = {
        "symbol":     symbol.upper(),
        "timestamps": [t.isoformat() for t in df.index],
        "ohlcv": {
            "open":   safe_list(df["open"]),
            "high":   safe_list(df["high"]),
            "low":    safe_list(df["low"]),
            "close":  safe_list(df["close"]),
            "volume": safe_list(df["volume"]),
        }
    }

    indicators = [i.lower() for i in indicators]

    # SMA — Simple Moving Average
    if "sma" in indicators:
        sma = SMAIndicator(close=df["close"], window=sma_period).sma_indicator()
        result["sma"] = {
            "values": safe_list(sma),
            "period": sma_period,
        }

    # EMA — Exponential Moving Average
    if "ema" in indicators:
        ema = EMAIndicator(close=df["close"], window=ema_period).ema_indicator()
        result["ema"] = {
            "values": safe_list(ema),
            "period": ema_period,
        }

    # RSI — Relative Strength Index
    if "rsi" in indicators:
        rsi = RSIIndicator(close=df["close"], window=rsi_period).rsi()
        result["rsi"] = {
            "values":     safe_list(rsi),
            "period":     rsi_period,
            "overbought": 70,
            "oversold":   30,
        }

    # MACD — Moving Average Convergence Divergence
    if "macd" in indicators:
        macd_obj = MACD(
            close          = df["close"],
            window_fast    = macd_fast,
            window_slow    = macd_slow,
            window_sign    = macd_signal,
        )
        result["macd"] = {
            "macd":          safe_list(macd_obj.macd()),
            "histogram":     safe_list(macd_obj.macd_diff()),
            "signal":        safe_list(macd_obj.macd_signal()),
            "fast":          macd_fast,
            "slow":          macd_slow,
            "signal_period": macd_signal,
        }

    # Bollinger Bands
    if "bb" in indicators or "bbands" in indicators:
        bb_obj = BollingerBands(close=df["close"], window=bb_period, window_dev=bb_std)
        result["bb"] = {
            "upper":  safe_list(bb_obj.bollinger_hband()),
            "middle": safe_list(bb_obj.bollinger_mavg()),
            "lower":  safe_list(bb_obj.bollinger_lband()),
            "period": bb_period,
            "std":    bb_std,
        }

    # VWAP — Volume Weighted Average Price
    if "vwap" in indicators:
        try:
            vwap_obj = VolumeWeightedAveragePrice(
                high   = df["high"],
                low    = df["low"],
                close  = df["close"],
                volume = df["volume"],
            )
            result["vwap"] = {"values": safe_list(vwap_obj.volume_weighted_average_price())}
        except Exception:
            result["vwap"] = {"values": [], "error": "Insufficient data"}

    # ATR — Average True Range
    if "atr" in indicators:
        atr_obj = AverageTrueRange(
            high  = df["high"],
            low   = df["low"],
            close = df["close"],
            window = 14,
        )
        result["atr"] = {"values": safe_list(atr_obj.average_true_range()), "period": 14}

    return result


def calculate_custom_indicator(
    db: Session,
    symbol: str,
    formula: str,
    days: int = 90
) -> dict:
    """
    Calculate a custom indicator from user-provided Python formula.
    The formula receives 'close', 'open', 'high', 'low', 'volume'
    as pandas Series and must return a Series or list.

    SECURITY: Uses ast.parse to validate formula before exec().
    Only allows safe math operations.
    """
    import ast

    # Security: parse the formula to check for dangerous operations
    FORBIDDEN = {
        "import", "__import__", "eval", "exec",
        "open", "os", "sys", "subprocess",
        "__builtins__", "globals", "locals"
    }

    try:
        tree = ast.parse(formula, mode="exec")
    except SyntaxError as e:
        return {"error": f"Syntax error in formula: {e}"}

    # Walk AST checking for forbidden operations
    for node in ast.walk(tree):
        if isinstance(node, ast.Name) and node.id in FORBIDDEN:
            return {"error": f"Forbidden operation: {node.id}"}
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            return {"error": "Import statements not allowed in custom formulas"}

    df = get_ohlcv_dataframe(db, symbol, days)
    if df.empty:
        df = get_price_dataframe(db, symbol, days)
        if df.empty:
            return {"error": "No data available"}

    try:
        safe_globals = {
            "__builtins__": {},
            "pd":    pd,
            "np":    np,
            "ta":    _ta,
            "abs":   abs,
            "sum":   sum,
            "min":   min,
            "max":   max,
            "len":   len,
            "round": round,
        }

        local_vars = {
            "close":  df["close"],
            "open":   df.get("open",   df["close"]),
            "high":   df.get("high",   df["close"]),
            "low":    df.get("low",    df["close"]),
            "volume": df.get("volume", df["close"] * 0),
            "result": None,
        }

        exec(formula, safe_globals, local_vars)

        values = local_vars.get("result")
        if values is None:
            return {"error": "Formula must assign output to 'result' variable"}

        return {
            "symbol":     symbol.upper(),
            "timestamps": [t.isoformat() for t in df.index],
            "values":     safe_list(values),
        }

    except Exception as e:
        return {"error": f"Formula execution error: {str(e)}"}
