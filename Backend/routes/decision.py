from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel, validator
from typing import Optional

from dependencies import get_db, get_current_user
from models.user import User

router = APIRouter()

VALID_COINS = [
    "BTC","ETH","BNB","SOL","ADA",
    "XRP","DOGE","MATIC","AVAX","LINK"
]


class TradeRequest(BaseModel):
    symbol:      str
    side:        str
    quantity:    float
    entry_price: Optional[float] = None

    @validator("symbol")
    def validate_symbol(cls, v):
        v = v.upper()
        if v not in [
            "BTC","ETH","BNB","SOL","ADA",
            "XRP","DOGE","MATIC","AVAX","LINK"
        ]:
            raise ValueError(f"Invalid symbol: {v}")
        return v

    @validator("side")
    def validate_side(cls, v):
        v = v.upper()
        if v not in ["BUY", "SELL"]:
            raise ValueError("Side must be BUY or SELL")
        return v

    @validator("quantity")
    def validate_quantity(cls, v):
        if v <= 0:
            raise ValueError("Quantity must be positive")
        if v > 1_000_000:
            raise ValueError("Quantity too large")
        return v


@router.post("/analyze-trade")
def analyze_trade(
    body:         TradeRequest,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """
    Analyze a trade using Historical Analogues engine.

    Finds 25 similar historical market situations
    and shows what happened after each one.

    Returns:
      matches_found:   number of similar situations found
      win_rate_7d:     % of matches where price rose in 7 days
      win_rate_14d:    % of matches where price rose in 14 days
      avg_return_14d:  average return 14 days after similar situations
      risk_score:      1-10 risk rating
      recommendation:  EXECUTE / WAIT / AVOID
      top_matches:     list of most similar historical moments
    """
    from ai.analogues import analyze_trade as run_analysis

    result = run_analysis(
        db          = db,
        symbol      = body.symbol,
        side        = body.side,
        quantity    = body.quantity,
        entry_price = body.entry_price,
    )

    if result.get("status") == "error":
        raise HTTPException(
            status_code=400,
            detail=result.get("message", "Analysis failed")
        )

    return result


@router.get("/analogues/{symbol}")
def get_analogues(
    symbol:       str,
    n_results:    int   = Query(25, ge=5, le=50),
    min_sim:      float = Query(0.75, ge=0.5, le=0.99),
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """
    Find historical market analogues for a coin.

    Returns the most similar past market situations
    and their outcomes without a specific trade in mind.
    """
    symbol = symbol.upper()
    if symbol not in VALID_COINS:
        raise HTTPException(status_code=400, detail="Invalid symbol")

    from ai.analogues import find_analogues

    result = find_analogues(
        db        = db,
        symbol    = symbol,
        n_results = n_results,
        min_sim   = min_sim,
    )

    if result.get("status") == "error":
        raise HTTPException(
            status_code=400,
            detail=result.get("message")
        )

    return result


@router.get("/summary")
def get_all_summaries(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """
    Get quick analogue summaries for all 10 coins.
    Used by Dashboard to show Decision Engine overview.
    """
    from ai.analogues import get_decision_summary
    import datetime

    results = []
    for coin in VALID_COINS:
        try:
            summary = get_decision_summary(db, coin)
            results.append(summary)
        except Exception as e:
            results.append({
                "symbol": coin,
                "status": "error",
                "error":  str(e),
            })

    return {
        "summaries":    results,
        "generated_at": datetime.datetime.utcnow().isoformat(),
    }


@router.get("/market-context/{symbol}")
def get_market_context(
    symbol:       str,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """Get current market context for a coin."""
    symbol = symbol.upper()
    if symbol not in VALID_COINS:
        raise HTTPException(status_code=400, detail="Invalid symbol")

    from ai.analogues import get_market_context as get_ctx
    return get_ctx(db, symbol)
