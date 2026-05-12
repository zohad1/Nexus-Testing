"""
NEXUS Holding Repository
Additional holding-specific database operations.
"""
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from models.holding import Holding
from typing import Optional


def get_all_holdings_admin(
    db:     Session,
    limit:  int = 100,
    offset: int = 0
) -> list:
    """
    Get all holdings across all users.
    Admin only endpoint.
    """
    return db.query(Holding).order_by(
        desc(Holding.created_at)
    ).offset(offset).limit(limit).all()


def count_total_holdings(db: Session) -> int:
    """Count total holdings across all portfolios."""
    return db.query(Holding).count()


def get_symbol_distribution(db: Session) -> list:
    """
    Get holding count per coin symbol.
    Returns: [{ symbol, count, total_value }]
    Useful for admin panel stats.
    """
    results = db.query(
        Holding.symbol,
        func.count(Holding.id).label("count"),
        func.sum(Holding.current_value).label("total_value")
    ).group_by(
        Holding.symbol
    ).all()

    return [
        {
            "symbol":      r.symbol,
            "count":       r.count,
            "total_value": round(float(r.total_value or 0), 2),
        }
        for r in results
    ]


def bulk_update_values(
    db:         Session,
    price_dict: dict
) -> int:
    """
    Update current_value for all holdings
    based on a {symbol: current_price} dict.
    Returns number of holdings updated.
    Called by scheduler when prices refresh.
    """
    updated  = 0
    holdings = db.query(Holding).all()

    for holding in holdings:
        price = price_dict.get(holding.symbol)
        if price and price > 0:
            holding.current_value = holding.quantity * price
            updated += 1

    if updated > 0:
        db.commit()

    return updated


def get_user_portfolio_value(
    db:      Session,
    user_id: int
) -> float:
    """
    Get total portfolio value for a user.
    Quick lookup without loading all holdings.
    """
    from models.portfolio import Portfolio

    portfolio = db.query(Portfolio).filter(
        Portfolio.user_id == user_id
    ).first()

    if not portfolio:
        return 0.0

    result = db.query(
        func.sum(Holding.current_value)
    ).filter(
        Holding.portfolio_id == portfolio.id
    ).scalar()

    return float(result or 0)
