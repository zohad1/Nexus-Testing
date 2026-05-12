"""
NEXUS Portfolio Service
Business logic for portfolio management and optimization.
"""
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from repositories import portfolio_repo
from repositories.holding_repo import bulk_update_values
from models.user import User
from typing import Optional
import math


# ── Coin metadata ──────────────────────────────────────────────────────────────
COIN_METADATA = {
    "BTC":  {"name": "Bitcoin",   "coin_id": "bitcoin"},
    "ETH":  {"name": "Ethereum",  "coin_id": "ethereum"},
    "BNB":  {"name": "BNB",       "coin_id": "binancecoin"},
    "SOL":  {"name": "Solana",    "coin_id": "solana"},
    "ADA":  {"name": "Cardano",   "coin_id": "cardano"},
    "XRP":  {"name": "XRP",       "coin_id": "ripple"},
    "DOGE": {"name": "Dogecoin",  "coin_id": "dogecoin"},
    "MATIC":{"name": "Polygon",   "coin_id": "matic-network"},
    "AVAX": {"name": "Avalanche", "coin_id": "avalanche-2"},
    "LINK": {"name": "Chainlink", "coin_id": "chainlink"},
}


def get_latest_price(db: Session, symbol: str) -> float:
    """Get the most recent price for a coin from DB."""
    from models.price import CryptoPrice
    from sqlalchemy import desc

    record = db.query(CryptoPrice).filter(
        CryptoPrice.symbol == symbol.upper()
    ).order_by(desc(CryptoPrice.timestamp)).first()

    return float(record.price) if record else 0.0


def get_full_portfolio(db: Session, user_id: int) -> dict:
    """
    Get complete portfolio with live prices and computed metrics.
    This is the main portfolio data endpoint.
    """
    portfolio = portfolio_repo.get_or_create_portfolio(db, user_id)
    holdings  = portfolio_repo.get_holdings(db, portfolio.id)

    if not holdings:
        return {
            "portfolio_id":   portfolio.id,
            "name":           portfolio.name,
            "total_value":    0.0,
            "total_invested": 0.0,
            "total_pnl":      0.0,
            "total_pnl_pct":  0.0,
            "holdings":       [],
        }

    total_value    = 0.0
    total_invested = 0.0
    results        = []

    for h in holdings:
        current_price = get_latest_price(db, h.symbol)
        if current_price == 0:
            current_price = h.entry_price

        current_value  = h.quantity * current_price
        invested_value = h.quantity * h.entry_price
        pnl            = current_value - invested_value
        pnl_pct        = ((current_price - h.entry_price) / h.entry_price * 100
                          if h.entry_price > 0 else 0.0)

        total_value    += current_value
        total_invested += invested_value

        results.append({
            "id":            h.id,
            "symbol":        h.symbol,
            "name":          COIN_METADATA.get(h.symbol, {}).get("name", h.symbol),
            "quantity":      h.quantity,
            "entry_price":   h.entry_price,
            "current_price": round(current_price, 6),
            "current_value": round(current_value, 2),
            "invested":      round(invested_value, 2),
            "pnl":           round(pnl, 2),
            "pnl_pct":       round(pnl_pct, 4),
            "weight_pct":    0.0,  # filled below after total known
        })

    # Calculate weight percentages
    for r in results:
        r["weight_pct"] = round(
            (r["current_value"] / total_value * 100) if total_value > 0 else 0,
            2
        )

    total_pnl     = total_value - total_invested
    total_pnl_pct = ((total_pnl / total_invested * 100)
                     if total_invested > 0 else 0.0)

    portfolio_repo.update_portfolio_value(db, portfolio.id, total_value)

    return {
        "portfolio_id":   portfolio.id,
        "name":           portfolio.name,
        "total_value":    round(total_value, 2),
        "total_invested": round(total_invested, 2),
        "total_pnl":      round(total_pnl, 2),
        "total_pnl_pct":  round(total_pnl_pct, 4),
        "holdings":       results,
    }


def add_holding(
    db:          Session,
    user_id:     int,
    symbol:      str,
    quantity:    float,
    entry_price: float,
) -> dict:
    """
    Add a new coin holding to user portfolio.
    Validates inputs and prevents duplicate symbols.
    """
    symbol = symbol.upper()

    if symbol not in COIN_METADATA:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid symbol. Supported: {', '.join(COIN_METADATA.keys())}"
        )

    if quantity <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Quantity must be greater than zero"
        )
    if entry_price <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Entry price must be greater than zero"
        )

    portfolio = portfolio_repo.get_or_create_portfolio(db, user_id)

    existing = portfolio_repo.get_holding_by_symbol(db, portfolio.id, symbol)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{symbol} already in portfolio. Update the existing holding instead."
        )

    coin_id = COIN_METADATA[symbol]["coin_id"]

    holding = portfolio_repo.create_holding(
        db           = db,
        portfolio_id = portfolio.id,
        symbol       = symbol,
        coin_id      = coin_id,
        quantity     = quantity,
        entry_price  = entry_price,
    )

    return {
        "message":     f"{symbol} added to portfolio",
        "holding_id":  holding.id,
        "symbol":      holding.symbol,
        "quantity":    holding.quantity,
        "entry_price": holding.entry_price,
    }


def update_holding(
    db:          Session,
    user_id:     int,
    holding_id:  int,
    quantity:    Optional[float] = None,
    entry_price: Optional[float] = None,
) -> dict:
    """
    Update a holding's quantity or entry price.
    Verifies ownership before updating.
    """
    portfolio = portfolio_repo.get_portfolio_by_user(db, user_id)
    if not portfolio:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Portfolio not found"
        )

    holding = portfolio_repo.get_holding_by_id(db, holding_id)
    if not holding or holding.portfolio_id != portfolio.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Holding not found"
        )

    if quantity is not None and quantity <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Quantity must be greater than zero"
        )
    if entry_price is not None and entry_price <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Entry price must be greater than zero"
        )

    updated = portfolio_repo.update_holding(db, holding_id, quantity, entry_price)

    return {
        "message":     f"{updated.symbol} holding updated",
        "holding_id":  updated.id,
        "symbol":      updated.symbol,
        "quantity":    updated.quantity,
        "entry_price": updated.entry_price,
    }


def remove_holding(
    db:         Session,
    user_id:    int,
    holding_id: int,
) -> dict:
    """
    Remove a holding from portfolio.
    Verifies ownership before deleting.
    """
    portfolio = portfolio_repo.get_portfolio_by_user(db, user_id)
    if not portfolio:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Portfolio not found"
        )

    holding = portfolio_repo.get_holding_by_id(db, holding_id)
    if not holding or holding.portfolio_id != portfolio.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Holding not found"
        )

    symbol = holding.symbol
    portfolio_repo.delete_holding(db, holding_id)

    return {"message": f"{symbol} removed from portfolio"}


def refresh_holding_values(db: Session) -> dict:
    """
    Update current_value for all holdings using latest prices.
    Called by scheduler every 15 minutes.
    """
    from data.fetch_prices import get_current_prices

    try:
        price_dict = get_current_prices()
        if not price_dict:
            return {"updated": 0, "status": "no prices available"}

        updated = bulk_update_values(db, price_dict)
        return {"updated": updated, "status": "success"}
    except Exception as e:
        return {"updated": 0, "status": "error", "error": str(e)}


def get_portfolio_metrics(db: Session, user_id: int) -> dict:
    """
    Get risk metrics for a portfolio.
    Simplified versions without full AI computation.
    Returns Sharpe ratio estimate, volatility, etc.
    """
    from models.price import CryptoPrice
    from sqlalchemy import desc
    import statistics

    portfolio = portfolio_repo.get_portfolio_by_user(db, user_id)
    if not portfolio:
        return {}

    holdings = portfolio_repo.get_holdings(db, portfolio.id)
    if not holdings:
        return {}

    total_pnl_pct_list = []
    for h in holdings:
        current_price = get_latest_price(db, h.symbol)
        if h.entry_price > 0 and current_price > 0:
            pnl_pct = (current_price - h.entry_price) / h.entry_price * 100
            total_pnl_pct_list.append(pnl_pct)

    if not total_pnl_pct_list:
        return {}

    avg_return = statistics.mean(total_pnl_pct_list)
    volatility = statistics.stdev(total_pnl_pct_list) if len(total_pnl_pct_list) > 1 else 0
    sharpe     = (avg_return / volatility) if volatility > 0 else 0

    return {
        "avg_return_pct": round(avg_return, 4),
        "volatility_pct": round(volatility, 4),
        "sharpe_ratio":   round(sharpe, 4),
        "max_return_pct": round(max(total_pnl_pct_list), 4),
        "min_return_pct": round(min(total_pnl_pct_list), 4),
    }
