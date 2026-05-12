# Module-level dict acting as an in-process sentiment cache.
# Keyed by coin symbol (e.g. "BTC"), value is the sentiment score dict
# returned by ai.sentiment.get_sentiment_scores().
# Updated every 20 minutes by the portfolio_refresh scheduler job.

_cache: dict = {}


def update(data: dict) -> None:
    _cache.clear()
    _cache.update(data)


def get(coin: str) -> dict | None:
    return _cache.get(coin.upper())


def get_all() -> dict:
    return dict(_cache)


def __getitem__(key):
    return _cache[key]


def __setitem__(key, value):
    _cache[key] = value


def __contains__(key):
    return key in _cache


def __len__():
    return len(_cache)
