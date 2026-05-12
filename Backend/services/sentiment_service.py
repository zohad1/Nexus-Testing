from sqlalchemy.orm import Session
from repositories import news_repo


def get_sentiment_scores(db: Session) -> list:
    rows = news_repo.get_sentiment_scores(db)
    result = []
    for row in rows:
        avg_score = row.avg_score or 0.0
        if avg_score > 0.2:
            label = "positive"
        elif avg_score < -0.2:
            label = "negative"
        else:
            label = "neutral"
        result.append(
            {
                "coin": row.coin,
                "sentiment_label": label,
                "sentiment_score": round(avg_score, 3),
                "articles_analyzed": row.article_count,
            }
        )
    return result


def get_coin_news(db: Session, coin: str, limit: int = 20) -> dict:
    rows = news_repo.get_news_by_coin(db, coin, limit)
    articles = [
        {
            "id": r.id,
            "title": r.title,
            "url": r.url,
            "source": r.source,
            "coin": r.coin,
            "sentiment_label": r.sentiment_label,
            "sentiment_score": r.sentiment_score,
            "published_at": r.published_at,
        }
        for r in rows
    ]
    return {"coin": coin.upper(), "total": len(articles), "articles": articles}
