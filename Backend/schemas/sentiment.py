from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class SentimentScore(BaseModel):
    coin: str
    sentiment_label: str
    sentiment_score: float
    articles_analyzed: int

    class Config:
        from_attributes = True


class NewsArticleResponse(BaseModel):
    id: int
    title: str
    url: Optional[str] = None
    source: Optional[str] = None
    coin: Optional[str] = None
    sentiment_label: Optional[str] = None
    sentiment_score: Optional[float] = None
    published_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class NewsListResponse(BaseModel):
    coin: str
    total: int
    articles: List[NewsArticleResponse]

    class Config:
        from_attributes = True
