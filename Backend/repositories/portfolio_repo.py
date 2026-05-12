"""
NEXUS Portfolio Repository
Database operations for portfolios and holdings.
"""
from sqlalchemy.orm import Session
from sqlalchemy import desc
from models.portfolio import Portfolio
from models.holding import Holding
from typing import Optional
from datetime import datetime


# ── Portfolio Operations ───────────────────────────────────────────────────────

def get_portfolio_by_user(
    db: Session, user_id: int
) -> Optional[Portfolio]:
    """Get a user's portfolio. Returns None if not found."""
    return db.query(Portfolio).filter(
        Portfolio.user_id == user_id
    ).first()


def get_or_create_portfolio(
    db: Session, user_id: int, name: str = "My Portfolio"
) -> Portfolio:
    """
    Get existing portfolio or create one if not found.
    Every user gets exactly one portfolio.
    """
    portfolio = get_portfolio_by_user(db, user_id)
    if portfolio:
        return portfolio

    portfolio = Portfolio(
        user_id     = user_id,
        name        = name,
        total_value = 0.0,
    )
    db.add(portfolio)
    db.commit()
    db.refresh(portfolio)
    return portfolio


def update_portfolio_value(
    db: Session, portfolio_id: int, total_value: float
) -> Optional[Portfolio]:
    """Update the cached total value of a portfolio."""
    portfolio = db.query(Portfolio).filter(
        Portfolio.id == portfolio_id
    ).first()
    if portfolio:
        portfolio.total_value = total_value
        portfolio.updated_at  = datetime.utcnow()
        db.commit()
        db.refresh(portfolio)
    return portfolio


# ── Holding Operations ─────────────────────────────────────────────────────────

def get_holdings(
    db: Session, portfolio_id: int
) -> list:
    """Get all holdings for a portfolio."""
    return db.query(Holding).filter(
        Holding.portfolio_id == portfolio_id
    ).order_by(desc(Holding.created_at)).all()


def get_holding_by_id(
    db: Session, holding_id: int
) -> Optional[Holding]:
    """Get a single holding by ID."""
    return db.query(Holding).filter(
        Holding.id == holding_id
    ).first()


def get_holding_by_symbol(
    db: Session, portfolio_id: int, symbol: str
) -> Optional[Holding]:
    """Get a holding by coin symbol within a portfolio."""
    return db.query(Holding).filter(
        Holding.portfolio_id == portfolio_id,
        Holding.symbol       == symbol.upper()
    ).first()


def create_holding(
    db:           Session,
    portfolio_id: int,
    symbol:       str,
    coin_id:      str,
    quantity:     float,
    entry_price:  float,
) -> Holding:
    """Add a new coin holding to a portfolio."""
    holding = Holding(
        portfolio_id  = portfolio_id,
        symbol        = symbol.upper(),
        coin_id       = coin_id,
        quantity      = quantity,
        entry_price   = entry_price,
        current_value = quantity * entry_price,
    )
    db.add(holding)
    db.commit()
    db.refresh(holding)
    return holding


def update_holding(
    db:          Session,
    holding_id:  int,
    quantity:    Optional[float] = None,
    entry_price: Optional[float] = None,
) -> Optional[Holding]:
    """Update quantity and/or entry price of a holding."""
    holding = get_holding_by_id(db, holding_id)
    if not holding:
        return None

    if quantity is not None:
        holding.quantity = quantity
    if entry_price is not None:
        holding.entry_price = entry_price

    holding.current_value = holding.quantity * holding.entry_price
    holding.updated_at    = datetime.utcnow()

    db.commit()
    db.refresh(holding)
    return holding


def update_holding_value(
    db:            Session,
    holding_id:    int,
    current_value: float,
) -> Optional[Holding]:
    """Update the cached current value of a holding."""
    holding = get_holding_by_id(db, holding_id)
    if holding:
        holding.current_value = current_value
        holding.updated_at    = datetime.utcnow()
        db.commit()
    return holding


def delete_holding(
    db: Session, holding_id: int
) -> bool:
    """Delete a holding permanently. Returns True if deleted."""
    holding = get_holding_by_id(db, holding_id)
    if not holding:
        return False
    db.delete(holding)
    db.commit()
    return True


def get_portfolio_summary(db: Session, portfolio_id: int) -> dict:
    """
    Get summary statistics for a portfolio.
    Returns total invested, number of holdings, etc.
    """
    holdings = get_holdings(db, portfolio_id)

    if not holdings:
        return {
            "holding_count":  0,
            "total_invested": 0.0,
            "total_value":    0.0,
        }

    total_invested = sum(h.quantity * h.entry_price for h in holdings)
    total_value    = sum(h.current_value or 0 for h in holdings)

    return {
        "holding_count":  len(holdings),
        "total_invested": round(total_invested, 2),
        "total_value":    round(total_value, 2),
    }
