from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel, validator
from typing import Optional, List

from dependencies import get_db, get_current_user
from models.user import User
from services.audit_service import log_action

router = APIRouter()

VALID_COINS = [
    "BTC","ETH","BNB","SOL","ADA",
    "XRP","DOGE","MATIC","AVAX","LINK"
]

VALID_STRATEGIES = [
    "max_sharpe",
    "min_volatility",
    "efficient_return",
    "equal_weight",
]


class OptimizeRequest(BaseModel):
    strategy:       str                  = "max_sharpe"
    target_return:  Optional[float]      = None
    custom_symbols: Optional[List[str]]  = None

    @validator("strategy")
    def validate_strategy(cls, v):
        if v not in VALID_STRATEGIES:
            raise ValueError(
                f"Strategy must be one of: {', '.join(VALID_STRATEGIES)}"
            )
        return v

    @validator("custom_symbols")
    def validate_symbols(cls, v):
        if v is None:
            return v
        invalid = [s for s in v if s.upper() not in VALID_COINS]
        if invalid:
            raise ValueError(f"Invalid symbols: {invalid}")
        return [s.upper() for s in v]


@router.post("/optimize")
def optimize_portfolio(
    body:         OptimizeRequest,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """
    Optimize current user portfolio using Markowitz theory.

    Strategies:
      max_sharpe:       Best risk-adjusted return (default)
      min_volatility:   Lowest risk allocation
      efficient_return: Minimum risk for a target return
      equal_weight:     Simple 1/N allocation

    Returns optimal weights, expected performance,
    risk metrics, and rebalancing actions.
    """
    from ai.optimization import optimize_user_portfolio
    from ai.optimization import optimize_portfolio as run_optimize

    if body.custom_symbols:
        result = run_optimize(
            db            = db,
            symbols       = body.custom_symbols,
            strategy      = body.strategy,
            target_return = body.target_return,
        )
    else:
        result = optimize_user_portfolio(
            db       = db,
            user_id  = current_user.id,
            strategy = body.strategy,
        )

    if result.get("status") == "no_portfolio":
        raise HTTPException(
            status_code=400,
            detail="No portfolio found. Add holdings first."
        )

    # Enrich result with frontend-friendly fields
    weights = result.get("weights", {})

    # coin_detail: sorted list with weight_pct + current_price for the weights table
    from ai.portfolio_data import get_current_prices
    symbols_with_weights = list(weights.keys())
    prices = get_current_prices(db, symbols_with_weights) if symbols_with_weights else {}

    result["coin_detail"] = sorted(
        [
            {
                "symbol":        sym,
                "weight":        round(w, 6),
                "weight_pct":    round(w * 100, 2),
                "current_price": prices.get(sym, 0.0),
            }
            for sym, w in weights.items()
        ],
        key=lambda x: -x["weight_pct"],
    )
    result["coins_optimized"] = len(result["coin_detail"])

    # Normalise performance values to percentages for display
    for key in ("expected_annual_return", "annual_volatility"):
        val = result.get(key)
        if val is not None and abs(val) < 10:
            result[key] = round(val * 100, 4)

    # Normalise risk_metrics fractions → percentages and add interpretation strings
    rm = result.get("risk_metrics")
    if rm:
        for key in ("var_95", "cvar_95", "max_drawdown", "annualised_volatility"):
            val = rm.get(key)
            if val is not None and abs(val) < 10:
                rm[key] = round(val * 100, 4)
        div = rm.get("diversification_ratio", 1.0)
        rm["interpretation"] = {
            "var_95":    f"On the worst 5% of days, daily loss exceeds {abs(rm.get('var_95', 0)):.2f}%",
            "cvar_95":   f"Average loss on those worst days: {abs(rm.get('cvar_95', 0)):.2f}%",
            "max_dd":    f"Worst historical drawdown: {abs(rm.get('max_drawdown', 0)):.2f}%",
            "div_ratio": (
                "Good diversification benefit"  if div > 1.1 else
                "Moderate diversification"      if div > 1.0 else
                "Low diversification benefit"
            ),
        }

    log_action(
        db,
        action  = "PORTFOLIO_OPTIMIZED",
        user_id = current_user.id,
        details = (
            f"Strategy: {body.strategy} | "
            f"Sharpe: {result.get('sharpe_ratio') or 0:.3f}"
        )
    )

    return result


@router.get("/strategies")
def get_strategies(
    current_user: User = Depends(get_current_user),
):
    """Get available optimization strategies with descriptions."""
    return {
        "strategies": [
            {
                "id":          "max_sharpe",
                "name":        "Maximum Sharpe Ratio",
                "description": "Maximizes risk-adjusted return. Best for most investors.",
                "use_case":    "Want the best return per unit of risk taken.",
                "recommended": True,
            },
            {
                "id":          "min_volatility",
                "name":        "Minimum Volatility",
                "description": "Minimizes portfolio volatility. Safest allocation.",
                "use_case":    "Risk-averse investors who prioritize stability.",
                "recommended": False,
            },
            {
                "id":          "efficient_return",
                "name":        "Efficient Return",
                "description": "Achieve a target return at minimum possible risk.",
                "use_case":    "When you have a specific return goal in mind.",
                "recommended": False,
            },
            {
                "id":          "equal_weight",
                "name":        "Equal Weight",
                "description": "Simple 1/N allocation across all holdings.",
                "use_case":    "Simple baseline or when uncertain about strategy.",
                "recommended": False,
            },
        ]
    }


@router.post("/custom")
def optimize_custom(
    symbols:      List[str],
    strategy:     str     = Query("max_sharpe"),
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """
    Optimize a custom set of coins.
    Does not require coins to be in your portfolio.
    Useful for exploring what-if scenarios.
    """
    from ai.optimization import optimize_portfolio as run_optimize

    symbols = [s.upper() for s in symbols]
    invalid = [s for s in symbols if s not in VALID_COINS]
    if invalid:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid coins: {invalid}"
        )

    if len(symbols) < 2:
        raise HTTPException(
            status_code=400,
            detail="Need at least 2 coins for optimization"
        )

    return run_optimize(
        db       = db,
        symbols  = symbols,
        strategy = strategy,
    )


@router.get("/risk/{symbol}")
def get_coin_risk(
    symbol:       str,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """
    Get risk metrics for a single coin.
    Shows historical volatility, max drawdown, etc.
    """
    symbol = symbol.upper()
    if symbol not in VALID_COINS:
        raise HTTPException(status_code=400, detail="Invalid symbol")

    from ai.portfolio_data import get_price_matrix
    import numpy as np

    price_df = get_price_matrix(db, [symbol], days=90)

    if price_df is None:
        raise HTTPException(status_code=404, detail="No price data available")

    returns    = price_df[symbol].pct_change().dropna()
    daily_vol  = float(returns.std()) * 100
    annual_vol = daily_vol * np.sqrt(365)
    max_dd_val = float(
        ((price_df[symbol] / price_df[symbol].cummax()) - 1).min() * 100
    )
    skewness = float(returns.skew())
    kurtosis = float(returns.kurtosis())

    return {
        "symbol":            symbol,
        "daily_volatility":  round(daily_vol,  4),
        "annual_volatility": round(annual_vol, 4),
        "max_drawdown":      round(max_dd_val, 4),
        "skewness":          round(skewness,   4),
        "kurtosis":          round(kurtosis,   4),
        "data_days":         len(price_df),
        "interpretation": {
            "volatility":   "High" if annual_vol > 80 else "Medium" if annual_vol > 40 else "Low",
            "max_drawdown": f"Worst historical loss: {abs(max_dd_val):.1f}%",
        }
    }


@router.get("/frontier")
def get_efficient_frontier(
    symbols:      Optional[str] = Query(None, description="Comma-separated coins"),
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """
    Get Efficient Frontier points for plotting.
    Returns return/volatility pairs for the frontier curve.
    """
    from ai.optimization import get_efficient_frontier_points
    from ai.portfolio_data import get_user_portfolio_coins, ALL_COINS

    if symbols:
        coin_list = [s.strip().upper() for s in symbols.split(",")]
        invalid   = [s for s in coin_list if s not in VALID_COINS]
        if invalid:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid coins: {invalid}"
            )
    else:
        coin_list = get_user_portfolio_coins(db, current_user.id)
        if not coin_list:
            coin_list = ALL_COINS[:5]

    points = get_efficient_frontier_points(db, coin_list, n_points=30)

    return {
        "symbols": coin_list,
        "points":  points,
        "count":   len(points),
    }
