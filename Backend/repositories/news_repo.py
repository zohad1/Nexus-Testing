from sqlalchemy.orm import Session
from sqlalchemy import func
from models.news import NewsArticle


def get_news_by_coin(db: Session, coin: str, limit: int = 20) -> list:
    return (
        db.query(NewsArticle)
        .filter(NewsArticle.coin == coin.upper(), NewsArticle.processed == 1)
        .order_by(NewsArticle.published_at.desc())
        .limit(limit)
        .all()
    )


def get_unprocessed_articles(db: Session, limit: int = 50) -> list:
    return (
        db.query(NewsArticle)
        .filter(NewsArticle.processed == 0)
        .order_by(NewsArticle.created_at.asc())
        .limit(limit)
        .all()
    )


def get_sentiment_scores(db: Session) -> list:
    return (
        db.query(
            NewsArticle.coin,
            func.avg(NewsArticle.sentiment_score).label("avg_score"),
            func.count(NewsArticle.id).label("article_count"),
        )
        .filter(NewsArticle.processed == 1)
        .group_by(NewsArticle.coin)
        .all()
    )


def save_article(
    db: Session,
    title: str,
    url: str,
    source: str,
    coin: str,
    published_at,
) -> bool:
    existing = db.query(NewsArticle).filter(NewsArticle.url == url).first()
    if existing:
        return False
    article = NewsArticle(
        title=title,
        url=url,
        source=source,
        coin=coin.upper() if coin else None,
        published_at=published_at,
    )
    db.add(article)
    db.commit()
    return True


def update_sentiment(db: Session, article_id: int, label: str, score: float):
    article = db.query(NewsArticle).filter(NewsArticle.id == article_id).first()
    if article:
        article.sentiment_label = label
        article.sentiment_score = score
        article.processed = 1
        db.commit()
