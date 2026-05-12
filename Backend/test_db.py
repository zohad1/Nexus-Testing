from database import SessionLocal
from models.price import CryptoPrice
from models.news import NewsArticle

db = SessionLocal()
try:
    price_count = db.query(CryptoPrice).count()
    news_count = db.query(NewsArticle).count()

    print(f"crypto_prices table : {price_count} rows")
    print(f"news_articles table : {news_count} rows")
    print()

    recent = (
        db.query(CryptoPrice)
        .order_by(CryptoPrice.timestamp.desc())
        .limit(3)
        .all()
    )
    print("3 most recent price records:")
    for r in recent:
        print(f"  {r.symbol:<6}  ${r.price:,.2f}")
finally:
    db.close()
