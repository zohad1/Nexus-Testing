from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from database import get_db
from dependencies import get_current_user
from models.user import User
from models.news import NewsArticle
from ai.sentiment import (
    get_sentiment_scores,
    get_coin_news_with_sentiment,
    get_model_status,
    analyze_text,
    process_unanalyzed_articles,
    is_model_loaded,
)
from pydantic import BaseModel

router = APIRouter()

VALID_COINS = {"BTC", "ETH", "BNB", "SOL", "ADA", "XRP", "DOGE", "MATIC", "AVAX", "LINK"}


class AnalyzeRequest(BaseModel):
    text: str


@router.get("/scores")
def get_scores(
    db:           Session = Depends(get_db),
    current_user: User    = Depends(get_current_user),
):
    """Get aggregated sentiment scores for all tracked coins."""
    return get_sentiment_scores(db)


@router.get("/news/{coin}")
def get_coin_news(
    coin:         str,
    limit:        int     = Query(default=20, ge=1, le=100),
    db:           Session = Depends(get_db),
    current_user: User    = Depends(get_current_user),
):
    """Get recent news articles with sentiment scores for a specific coin."""
    coin = coin.upper()
    if coin not in VALID_COINS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid coin. Supported: {', '.join(sorted(VALID_COINS))}",
        )
    return get_coin_news_with_sentiment(db, coin, limit)


@router.get("/status")
def sentiment_status(
    db:           Session = Depends(get_db),
    current_user: User    = Depends(get_current_user),
):
    """Get FinBERT model status and article processing statistics."""
    model   = get_model_status()
    total   = db.query(func.count(NewsArticle.id)).scalar() or 0
    done    = db.query(func.count(NewsArticle.id)).filter(NewsArticle.processed == 1).scalar() or 0
    pending = db.query(func.count(NewsArticle.id)).filter(NewsArticle.processed == 0).scalar() or 0
    errors  = db.query(func.count(NewsArticle.id)).filter(NewsArticle.processed == -1).scalar() or 0

    return {
        "model":    model,
        "articles": {
            "total":     total,
            "processed": done,
            "pending":   pending,
            "errors":    errors,
        },
    }


@router.post("/analyze")
def analyze_single(
    body:         AnalyzeRequest,
    current_user: User = Depends(get_current_user),
):
    """Analyze sentiment of a single text using FinBERT."""
    if not is_model_loaded():
        raise HTTPException(
            status_code=503,
            detail="FinBERT model is not loaded yet. Try again in a few seconds.",
        )
    result = analyze_text(body.text)
    if result is None:
        raise HTTPException(status_code=422, detail="Text too short or could not be analyzed.")
    return result


@router.post("/process-batch")
def process_batch(
    db:           Session = Depends(get_db),
    current_user: User    = Depends(get_current_user),
):
    """Manually trigger sentiment processing of unanalyzed articles."""
    if not is_model_loaded():
        raise HTTPException(
            status_code=503,
            detail="FinBERT model is not loaded yet. Try again in a few seconds.",
        )
    return process_unanalyzed_articles(db)
