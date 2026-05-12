"""
NEXUS Portfolio Data Preparation
Loads and formats price history for
PyPortfolioOpt portfolio optimization.

PyPortfolioOpt needs:
  - Price DataFrame: rows=dates, columns=coin symbols
  - At least 30 days of overlapping history
  - No missing values in the price matrix
"""
import pandas as pd
import numpy as np
from sqlalchemy.orm import Session
from sqlalchemy import desc
from models.price import CryptoPrice
from datetime import datetime, timedelta
from typing import Optional, List, Tuple
import logging

logger = logging.getLogger("nexus.ai.portfolio_data")


# All coins NEXUS tracks
ALL_COINS = [
    "BTC", "ETH", "BNB", "SOL", "ADA",
    "XRP", "DOGE", "MATIC", "AVAX", "LINK"
]


def get_price_matrix(
    db:      Session,
    symbols: List[str],
    days:    int = 90,
) -> Optional[pd.DataFrame]:
    """
    Build a price matrix for multiple coins.

    Returns DataFrame where:
      rows    = dates (one per day)
      columns = coin symbols
      values  = closing price

    PyPortfolioOpt needs this exact format.
    Returns None if insufficient data.
    """
    cutoff = datetime.utcnow() - timedelta(days=days)

    coin_series = {}

    for symbol in symbols:
        records = db.query(CryptoPrice).filter(
            CryptoPrice.symbol    == symbol.upper(),
            CryptoPrice.timestamp >= cutoff,
        ).order_by(CryptoPrice.timestamp.asc()).all()

        if len(records) < 20:
            logger.warning(f"{symbol}: insufficient data ({len(records)} records)")
            continue

        # Convert to pandas Series indexed by date — skip zero prices
        series = pd.Series(
            {r.timestamp.date(): float(r.price)
             for r in records if r.price and float(r.price) > 0}
        )

        if series.empty:
            logger.warning(f"{symbol}: all prices are zero — skipping")
            continue

        # Keep last price per day
        series = series.groupby(level=0).last()

        # Need at least 20 distinct calendar days for meaningful returns
        if len(series) < 20:
            logger.warning(
                f"{symbol}: only {len(series)} distinct days of non-zero prices — skipping"
            )
            continue

        coin_series[symbol] = series

    if len(coin_series) < 2:
        logger.warning("Need at least 2 coins with data for optimization")
        return None

    # Build DataFrame from all series
    df = pd.DataFrame(coin_series)

    # Forward fill missing days (holidays/gaps)
    df = df.sort_index()
    df = df.ffill()
    df = df.dropna()

    if len(df) < 20:
        logger.warning(f"Only {len(df)} overlapping days — need 20+")
        return None

    logger.info(
        f"Price matrix built: {len(df)} days × "
        f"{len(df.columns)} coins"
    )
    return df


def get_current_prices(
    db:      Session,
    symbols: List[str],
) -> dict:
    """
    Get the most recent price for each coin.
    Used for calculating current portfolio value.
    """
    prices = {}

    for symbol in symbols:
        record = db.query(CryptoPrice).filter(
            CryptoPrice.symbol == symbol.upper()
        ).order_by(
            desc(CryptoPrice.timestamp)
        ).first()

        if record:
            prices[symbol] = float(record.price)

    return prices


def get_user_portfolio_coins(db: Session, user_id: int) -> List[str]:
    """
    Get list of coin symbols in a user's portfolio.
    Used to filter which coins to optimize.
    """
    from models.portfolio import Portfolio
    from models.holding   import Holding

    portfolio = db.query(Portfolio).filter(
        Portfolio.user_id == user_id
    ).first()

    if not portfolio:
        return []

    holdings = db.query(Holding).filter(
        Holding.portfolio_id == portfolio.id
    ).all()

    return [h.symbol for h in holdings if h.quantity > 0]


def get_portfolio_value_breakdown(
    db:      Session,
    user_id: int,
) -> Optional[dict]:
    """
    Get current portfolio value and coin breakdown.
    Used as input for optimization.

    Returns:
    {
      total_value:  float (total portfolio in USD)
      holdings: [
        {symbol, quantity, current_price, current_value, weight_pct}
      ]
    }
    """
    from models.portfolio import Portfolio
    from models.holding   import Holding

    portfolio = db.query(Portfolio).filter(
        Portfolio.user_id == user_id
    ).first()

    if not portfolio:
        return None

    holdings = db.query(Holding).filter(
        Holding.portfolio_id == portfolio.id
    ).all()

    if not holdings:
        return None

    # Get current prices
    symbols        = [h.symbol for h in holdings]
    current_prices = get_current_prices(db, symbols)

    # Calculate values
    breakdown   = []
    total_value = 0.0

    for h in holdings:
        price = current_prices.get(h.symbol, float(h.entry_price))
        value = float(h.quantity) * price
        total_value += value

        breakdown.append({
            "symbol":        h.symbol,
            "quantity":      float(h.quantity),
            "entry_price":   float(h.entry_price),
            "current_price": price,
            "current_value": round(value, 2),
        })

    # Calculate weight percentages
    for item in breakdown:
        item["weight_pct"] = round(
            item["current_value"] / total_value * 100
            if total_value > 0 else 0, 2
        )

    return {
        "total_value": round(total_value, 2),
        "holdings":    breakdown,
        "coin_count":  len(breakdown),
    }
