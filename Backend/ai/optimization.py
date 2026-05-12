"""
NEXUS Portfolio Optimization Engine
Uses PyPortfolioOpt (Markowitz MPT) to find optimal asset allocations.

Strategies supported:
  max_sharpe       — maximize risk-adjusted return (Sharpe ratio)
  min_volatility   — minimize portfolio volatility
  efficient_return — hit a target return with minimum risk
  equal_weight     — 1/N fallback (no optimization needed)

Risk metrics:
  VaR 95%, CVaR 95%, max_drawdown, diversification_ratio,
  correlation_matrix
"""
import numpy as np
import pandas as pd
from sqlalchemy.orm import Session
from typing import Optional, List
import logging

logger = logging.getLogger("nexus.ai.optimization")

# Weight bounds — no coin below 2% or above 60% of portfolio
MIN_WEIGHT = 0.02
MAX_WEIGHT = 0.60
MIN_COINS  = 2


# ── Helpers ────────────────────────────────────────────────────────────────

def _equal_weight_result(symbols: List[str], reason: str = "") -> dict:
    """Fallback 1/N equal-weight allocation."""
    n      = len(symbols)
    weight = round(1.0 / n, 6)
    return {
        "strategy":  "equal_weight",
        "weights":   {s: weight for s in symbols},
        "expected_annual_return": None,
        "annual_volatility":      None,
        "sharpe_ratio":           None,
        "fallback_reason":        reason or "equal weight requested",
    }


# ── Core Optimizer ─────────────────────────────────────────────────────────

def optimize_portfolio(
    db:            Session,
    symbols:       List[str],
    strategy:      str   = "max_sharpe",
    target_return: Optional[float] = None,
    days:          int   = 90,
) -> dict:
    """
    Run mean-variance optimization on the given coins.

    Returns:
      strategy, weights {symbol: weight}, expected_annual_return,
      annual_volatility, sharpe_ratio, fallback_reason (if used)
    """
    from pypfopt import EfficientFrontier, expected_returns, risk_models
    from ai.portfolio_data import get_price_matrix

    if len(symbols) < MIN_COINS:
        return _equal_weight_result(
            symbols, f"need {MIN_COINS}+ coins, got {len(symbols)}"
        )

    if strategy == "equal_weight":
        return _equal_weight_result(symbols)

    # Build price matrix
    price_df = get_price_matrix(db, symbols, days=days)
    if price_df is None or len(price_df.columns) < MIN_COINS:
        return _equal_weight_result(symbols, "insufficient price data")

    # Use only coins that have data
    available = list(price_df.columns)

    try:
        # Expected returns — annualised mean historical return
        mu = expected_returns.mean_historical_return(price_df)

        # Covariance — Ledoit-Wolf shrinkage (more stable than sample_cov)
        try:
            S = risk_models.CovarianceShrinkage(price_df).ledoit_wolf()
        except Exception:
            S = risk_models.sample_cov(price_df)

        ef = EfficientFrontier(
            mu, S,
            weight_bounds=(MIN_WEIGHT, MAX_WEIGHT),
        )

        if strategy == "max_sharpe":
            ef.max_sharpe(risk_free_rate=0.02)

        elif strategy == "min_volatility":
            ef.min_volatility()

        elif strategy == "efficient_return":
            t = target_return if target_return is not None else float(mu.mean())
            # Clamp to achievable range
            t = max(float(mu.min()), min(float(mu.max()), t))
            ef.efficient_return(t)

        else:
            return _equal_weight_result(symbols, f"unknown strategy: {strategy}")

        cleaned = ef.clean_weights()
        perf    = ef.portfolio_performance(risk_free_rate=0.02, verbose=False)

        return {
            "strategy":               strategy,
            "weights":                {k: round(v, 6) for k, v in cleaned.items() if v > 0},
            "expected_annual_return": round(float(perf[0]), 6),
            "annual_volatility":      round(float(perf[1]), 6),
            "sharpe_ratio":           round(float(perf[2]), 6),
            "fallback_reason":        None,
            "coins_used":             available,
        }

    except Exception as e:
        logger.warning(f"Optimization failed: {e}")
        return _equal_weight_result(
            available,
            f"Optimization failed ({str(e)[:50]}). Using equal weights.",
        )


# ── Risk Metrics ───────────────────────────────────────────────────────────

def calculate_risk_metrics(
    db:      Session,
    symbols: List[str],
    weights: dict,
    days:    int = 90,
) -> dict:
    """
    Calculate portfolio risk metrics.

    Returns:
      var_95, cvar_95, max_drawdown, diversification_ratio,
      correlation_matrix
    """
    from ai.portfolio_data import get_price_matrix

    price_df = get_price_matrix(db, symbols, days=days)
    if price_df is None:
        return {}

    # Align weights with available columns
    w_arr = np.array([
        weights.get(col, 0.0) for col in price_df.columns
    ])
    total = w_arr.sum()
    if total == 0:
        return {}
    w_arr = w_arr / total  # normalise to sum=1

    # Daily returns
    returns = price_df.pct_change().dropna()

    # Portfolio daily returns
    port_returns = returns.values @ w_arr

    # VaR 95% (Historical Simulation)
    var_95  = float(np.percentile(port_returns, 5))

    # CVaR 95% (Expected Shortfall)
    cvar_95 = float(port_returns[port_returns <= var_95].mean())

    # Max drawdown
    cum       = np.cumprod(1 + port_returns)
    roll_max  = np.maximum.accumulate(cum)
    drawdowns = (cum - roll_max) / roll_max
    max_dd    = float(drawdowns.min())

    # Diversification ratio: weighted avg vol / portfolio vol
    individual_vols = returns.std() * np.sqrt(252)
    weighted_avg_vol = float((individual_vols.values * w_arr).sum())
    cov_matrix       = returns.cov() * 252
    port_vol         = float(np.sqrt(w_arr @ cov_matrix.values @ w_arr))
    diversification  = (
        round(weighted_avg_vol / port_vol, 4) if port_vol > 0 else 1.0
    )

    # Correlation matrix
    corr = returns.corr().round(4)
    corr_dict = {
        col: {row: float(corr.loc[row, col]) for row in corr.index}
        for col in corr.columns
    }

    return {
        "var_95":                round(var_95,  6),
        "cvar_95":               round(cvar_95, 6),
        "max_drawdown":          round(max_dd,  6),
        "diversification_ratio": diversification,
        "correlation_matrix":    corr_dict,
        "annualised_volatility": round(port_vol, 6),
    }


# ── Rebalancing Actions ────────────────────────────────────────────────────

def calculate_rebalancing(
    current_holdings: list,
    optimal_weights:  dict,
    total_value:      float,
) -> list:
    """
    Compute BUY / SELL actions to move from current allocation
    to optimal weights.

    Ignores actions smaller than $10 (transaction cost floor).

    Returns list of:
      {symbol, action, current_weight_pct, target_weight_pct,
       current_value, target_value, difference_usd}
    """
    MIN_ACTION = 10.0  # USD — ignore tiny rebalances

    # Build current weight map
    current_map = {h["symbol"]: h for h in current_holdings}

    actions = []
    all_symbols = set(list(optimal_weights.keys()) + list(current_map.keys()))

    for symbol in all_symbols:
        current_val   = current_map.get(symbol, {}).get("current_value", 0.0)
        target_weight = optimal_weights.get(symbol, 0.0)
        target_val    = total_value * target_weight
        diff_usd      = target_val - current_val

        if abs(diff_usd) < MIN_ACTION:
            continue

        current_weight_pct = (current_val / total_value * 100) if total_value > 0 else 0.0
        target_weight_pct  = target_weight * 100

        actions.append({
            "symbol":              symbol,
            "action":              "BUY" if diff_usd > 0 else "SELL",
            "current_weight_pct":  round(current_weight_pct, 2),
            "target_weight_pct":   round(target_weight_pct,  2),
            "current_value":       round(current_val,  2),
            "target_value":        round(target_val,   2),
            "difference_usd":      round(diff_usd,     2),
        })

    # Sort: largest rebalances first
    actions.sort(key=lambda x: abs(x["difference_usd"]), reverse=True)
    return actions


# ── User Portfolio Optimizer ───────────────────────────────────────────────

def optimize_user_portfolio(
    db:       Session,
    user_id:  int,
    strategy: str = "max_sharpe",
) -> dict:
    """
    Full optimization pipeline for a user's existing portfolio.

    1. Get current holdings from DB
    2. Run optimize_portfolio on those coins
    3. Add risk_metrics
    4. Add rebalancing_actions

    Returns complete optimization result dict.
    """
    from ai.portfolio_data import (
        get_user_portfolio_coins,
        get_portfolio_value_breakdown,
    )

    symbols = get_user_portfolio_coins(db, user_id)
    if not symbols:
        return {"error": "No holdings found", "strategy": strategy}

    breakdown = get_portfolio_value_breakdown(db, user_id)
    if not breakdown:
        return {"error": "Could not calculate portfolio value", "strategy": strategy}

    total_value = breakdown["total_value"]

    # Run optimization
    opt_result = optimize_portfolio(db, symbols, strategy=strategy)

    # Risk metrics on optimal weights
    risk = calculate_risk_metrics(
        db, symbols, opt_result.get("weights", {}),
    )

    # Rebalancing actions
    rebalance = calculate_rebalancing(
        breakdown["holdings"],
        opt_result.get("weights", {}),
        total_value,
    )

    return {
        **opt_result,
        "total_portfolio_value":  total_value,
        "current_holdings":       breakdown["holdings"],
        "risk_metrics":           risk,
        "rebalancing_actions":    rebalance,
        "rebalancing_count":      len(rebalance),
    }


# ── Efficient Frontier ─────────────────────────────────────────────────────

def get_efficient_frontier_points(
    db:       Session,
    symbols:  List[str],
    n_points: int = 50,
) -> list:
    """
    Sample points along the efficient frontier curve.

    Returns list of {return, volatility, sharpe} dicts
    for plotting the risk-return tradeoff.
    """
    from pypfopt import EfficientFrontier, expected_returns, risk_models
    from ai.portfolio_data import get_price_matrix

    price_df = get_price_matrix(db, symbols)
    if price_df is None or len(price_df.columns) < MIN_COINS:
        return []

    try:
        mu = expected_returns.mean_historical_return(price_df)
        try:
            S = risk_models.CovarianceShrinkage(price_df).ledoit_wolf()
        except Exception:
            S = risk_models.sample_cov(price_df)

        # Determine feasible return range
        min_ret = float(mu.min()) * 0.8
        max_ret = float(mu.max()) * 1.2
        targets = np.linspace(min_ret, max_ret, n_points)

        points = []
        for target in targets:
            try:
                ef = EfficientFrontier(
                    mu, S, weight_bounds=(MIN_WEIGHT, MAX_WEIGHT)
                )
                ef.efficient_return(
                    max(float(mu.min()), min(float(mu.max()), target))
                )
                perf = ef.portfolio_performance(
                    risk_free_rate=0.02, verbose=False
                )
                points.append({
                    "return":     round(float(perf[0]), 6),
                    "volatility": round(float(perf[1]), 6),
                    "sharpe":     round(float(perf[2]), 6),
                })
            except Exception:
                continue

        return points

    except Exception as e:
        logger.warning(f"Efficient frontier failed: {e}")
        return []
