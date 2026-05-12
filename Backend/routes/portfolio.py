from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import Optional

from dependencies import get_db, get_current_user
from models.user import User
from schemas.portfolio import AddHoldingRequest, UpdateHoldingRequest
from services import portfolio_service
from services.audit_service import log_action

router = APIRouter()


@router.get("")
def get_portfolio(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db)
):
    """
    Get the current user's full portfolio with live prices.
    Returns all holdings with P&L calculations.
    """
    return portfolio_service.get_full_portfolio(db, current_user.id)


@router.get("/metrics")
def get_portfolio_metrics(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db)
):
    """
    Get risk metrics for the current user's portfolio.
    Returns Sharpe ratio, volatility, average return.
    """
    return portfolio_service.get_portfolio_metrics(db, current_user.id)


@router.post("/holdings", status_code=201)
def add_holding(
    body:         AddHoldingRequest,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db)
):
    """
    Add a new coin holding to portfolio.
    Each symbol can only appear once per portfolio.
    """
    result = portfolio_service.add_holding(
        db          = db,
        user_id     = current_user.id,
        symbol      = body.symbol,
        quantity    = body.quantity,
        entry_price = body.entry_price,
    )

    log_action(
        db,
        action  = "HOLDING_ADDED",
        user_id = current_user.id,
        details = f"Added {body.quantity} {body.symbol} at ${body.entry_price}"
    )

    return result


@router.put("/holdings/{holding_id}")
def update_holding(
    holding_id:   int,
    body:         UpdateHoldingRequest,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db)
):
    """
    Update quantity or entry price of a holding.
    User can only update their own holdings.
    """
    if body.quantity is None and body.entry_price is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide at least one of: quantity, entry_price"
        )

    result = portfolio_service.update_holding(
        db          = db,
        user_id     = current_user.id,
        holding_id  = holding_id,
        quantity    = body.quantity,
        entry_price = body.entry_price,
    )

    log_action(
        db,
        action  = "HOLDING_UPDATED",
        user_id = current_user.id,
        details = f"Updated holding {holding_id}"
    )

    return result


@router.delete("/holdings/{holding_id}")
def delete_holding(
    holding_id:   int,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db)
):
    """
    Remove a holding from portfolio.
    User can only delete their own holdings.
    """
    result = portfolio_service.remove_holding(
        db         = db,
        user_id    = current_user.id,
        holding_id = holding_id,
    )

    log_action(
        db,
        action  = "HOLDING_DELETED",
        user_id = current_user.id,
        details = f"Deleted holding {holding_id}"
    )

    return result


@router.get("/optimize")
def optimize_portfolio(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db)
):
    """
    Run portfolio optimization using PyPortfolioOpt.
    Returns recommended weights and expected performance.
    Falls back to equal weight if AI not yet trained.
    """
    try:
        from ai.optimization import get_optimal_weights
        portfolio = portfolio_service.get_full_portfolio(db, current_user.id)

        if not portfolio["holdings"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No holdings in portfolio to optimize"
            )

        result = get_optimal_weights(db)

        log_action(
            db,
            action  = "PORTFOLIO_OPTIMIZED",
            user_id = current_user.id,
            details = f"Sharpe: {result.get('sharpe_ratio', 'N/A')}"
        )

        return result

    except ImportError:
        portfolio = portfolio_service.get_full_portfolio(db, current_user.id)
        symbols   = [h["symbol"] for h in portfolio["holdings"]]
        n         = len(symbols) if symbols else 1
        weights   = {s: round(1/n, 4) for s in symbols}

        return {
            "message":                "AI optimization coming soon. Showing equal weights.",
            "weights":                weights,
            "expected_annual_return": 0.0,
            "annual_volatility":      0.0,
            "sharpe_ratio":           0.0,
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Optimization failed: {str(e)}"
        )
