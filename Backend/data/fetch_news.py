"""
NEXUS News Fetcher
Fetches crypto news from NewsAPI and CoinGecko News.
Articles are stored unprocessed for FinBERT to analyze later.
"""
import requests
from datetime import datetime, timedelta
from database import SessionLocal
from models.news import NewsArticle
from config import settings
from pycoingecko import CoinGeckoAPI

cg = CoinGeckoAPI()

# Coins to track with their search keywords
COINS_TO_TRACK = [
    {"symbol": "BTC",  "keywords": "bitcoin cryptocurrency"},
    {"symbol": "ETH",  "keywords": "ethereum cryptocurrency"},
    {"symbol": "SOL",  "keywords": "solana cryptocurrency"},
    {"symbol": "BNB",  "keywords": "binance BNB cryptocurrency"},
    {"symbol": "ADA",  "keywords": "cardano cryptocurrency"},
    {"symbol": "XRP",  "keywords": "ripple XRP cryptocurrency"},
    {"symbol": "DOGE", "keywords": "dogecoin cryptocurrency"},
    {"symbol": "AVAX", "keywords": "avalanche AVAX cryptocurrency"},
]

# General crypto news keywords
GENERAL_KEYWORDS = "cryptocurrency market bitcoin ethereum"


def save_article(
    db,
    title:        str,
    url:          str,
    source:       str,
    coin:         str,
    published_at: datetime,
) -> bool:
    """
    Save a news article to database.
    Returns True if saved, False if duplicate.
    """
    # Skip articles with empty or removed titles
    if not title or title == "[Removed]" or len(title.strip()) < 10:
        return False

    # Check for duplicate by URL
    if url:
        existing = db.query(NewsArticle).filter(
            NewsArticle.url == url
        ).first()
        if existing:
            return False

    article = NewsArticle(
        title        = title[:500],
        url          = url[:500] if url else None,
        source       = source[:100] if source else "Unknown",
        coin         = coin,
        published_at = published_at,
        processed    = 0,
    )
    db.add(article)
    return True


def fetch_from_newsapi() -> dict:
    """
    Fetch news from NewsAPI.
    Requires NEWS_API_KEY in .env
    Free tier: 100 requests per day.
    """
    if not settings.NEWS_API_KEY:
        print("[News] No NewsAPI key configured. Skipping NewsAPI fetch.")
        return {"saved": 0, "source": "newsapi", "status": "skipped"}

    db = SessionLocal()
    total_saved = 0

    try:
        base_url = "https://newsapi.org/v2/everything"

        for coin in COINS_TO_TRACK:
            try:
                response = requests.get(base_url, params={
                    "q":        coin["keywords"],
                    "language": "en",
                    "sortBy":   "publishedAt",
                    "pageSize": 10,
                    "apiKey":   settings.NEWS_API_KEY,
                }, timeout=10)

                if response.status_code != 200:
                    print(f"[NewsAPI] Error for {coin['symbol']}: {response.status_code}")
                    continue

                articles = response.json().get("articles", [])

                for article in articles:
                    title  = article.get("title", "")
                    url    = article.get("url", "")
                    source = article.get("source", {}).get("name", "NewsAPI")
                    pub_at = article.get("publishedAt", "")

                    # Parse published date
                    try:
                        published_at = datetime.fromisoformat(
                            pub_at.replace("Z", "+00:00")
                        ).replace(tzinfo=None)
                    except Exception:
                        published_at = datetime.utcnow()

                    if save_article(db, title, url, source, coin["symbol"], published_at):
                        total_saved += 1

                db.commit()

            except Exception as e:
                print(f"[NewsAPI] Failed for {coin['symbol']}: {e}")
                continue

        print(f"[NewsAPI] Saved {total_saved} new articles")
        return {"saved": total_saved, "source": "newsapi", "status": "success"}

    except Exception as e:
        print(f"[NewsAPI] General error: {e}")
        db.rollback()
        return {"saved": 0, "source": "newsapi", "status": "error"}

    finally:
        db.close()


def fetch_from_coingecko() -> dict:
    """
    Fetch news from CoinGecko News endpoint.
    No API key needed.
    """
    db = SessionLocal()
    total_saved = 0

    try:
        import requests as _req
        resp = _req.get(
            "https://api.coingecko.com/api/v3/news",
            params={"per_page": 50},
            timeout=15,
        )
        resp.raise_for_status()
        news_data = resp.json().get("data", [])

        for item in news_data:
            title  = item.get("title", "")
            url    = item.get("url", "")
            source = item.get("author", "CoinGecko")

            # Detect which coin this news is about
            title_lower = title.lower()
            coin = "CRYPTO"  # Default for general news

            coin_keywords = {
                "BTC":  ["bitcoin", " btc "],
                "ETH":  ["ethereum", " eth "],
                "SOL":  ["solana", " sol "],
                "BNB":  ["binance", " bnb "],
                "ADA":  ["cardano", " ada "],
                "XRP":  ["ripple", " xrp "],
                "DOGE": ["dogecoin", "doge"],
                "AVAX": ["avalanche", " avax "],
                "POL":  ["polygon", "matic", " pol "],
                "LINK": ["chainlink", " link "],
            }

            for symbol, keywords in coin_keywords.items():
                if any(kw in title_lower for kw in keywords):
                    coin = symbol
                    break

            if save_article(db, title, url, source, coin, datetime.utcnow()):
                total_saved += 1

        db.commit()
        print(f"[CoinGecko News] Saved {total_saved} new articles")
        return {"saved": total_saved, "source": "coingecko", "status": "success"}

    except Exception as e:
        print(f"[CoinGecko News] Error: {e}")
        db.rollback()
        return {"saved": 0, "source": "coingecko", "status": "error"}

    finally:
        db.close()


def fetch_news() -> dict:
    """
    Main news fetch function called by scheduler.
    Runs both NewsAPI and CoinGecko fetchers.
    """
    print(f"[News] Starting news fetch at {datetime.utcnow()}")

    result1 = fetch_from_newsapi()
    result2 = fetch_from_coingecko()

    total = result1["saved"] + result2["saved"]
    print(f"[News] Total new articles saved: {total}")

    return {
        "total_saved": total,
        "newsapi":     result1,
        "coingecko":   result2,
    }


def get_unprocessed_count(db) -> int:
    """Get count of articles not yet analyzed by AI."""
    return db.query(NewsArticle).filter(
        NewsArticle.processed == 0
    ).count()


if __name__ == "__main__":
    print("Testing news fetch...")
    result = fetch_news()
    print("Result:", result)
