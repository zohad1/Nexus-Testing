"""
NEXUS Text Preprocessor
Cleans and prepares news headlines
for FinBERT and LSTM sentiment analysis.
"""
import re
from typing import Optional


BULLISH_TERMS = {
    "surge", "soar", "rally", "moon", "pump", "hodl",
    "buy", "breakout", "accumulate", "adoption", "record",
    "ath", "all-time high", "recovery", "upgrade", "launch",
    "partnership", "approval", "etf", "support", "golden cross",
    "bullish", "milestone", "institutional",
}

BEARISH_TERMS = {
    "crash", "plunge", "drop", "dump", "sell", "bear",
    "regulation", "ban", "hack", "exploit", "rug pull",
    "scam", "fraud", "fud", "fear", "correction", "breakdown",
    "death cross", "lawsuit", "sec", "investigation",
    "crackdown", "ponzi", "collapse", "liquidation", "bearish",
}


def clean_text(text: str) -> str:
    """
    Clean raw news text for sentiment analysis.
    Removes URLs, HTML, handles, cashtags.
    Truncates to 512 tokens (FinBERT limit).
    """
    if not text or not isinstance(text, str):
        return ""

    text = re.sub(r'https?://\S+|www\.\S+', '', text)
    text = re.sub(r'<[^>]+>', '', text)
    text = re.sub(r'@\w+', '', text)
    text = re.sub(r'\$([A-Z]{2,6})', r'\1', text)
    text = re.sub(r'[^\w\s\.\,\!\?\-\%\$\+]', ' ', text)
    text = re.sub(r'([.!?])\1+', r'\1', text)
    text = re.sub(r'\s+', ' ', text).strip()

    words = text.split()
    if len(words) > 100:
        text = ' '.join(words[:100])

    return text


def extract_coin_from_text(text: str) -> str:
    """
    Detect which coin an article is about.
    Returns coin symbol or CRYPTO for general articles.
    """
    text_lower = text.lower()

    coin_patterns = {
        "BTC":   ["bitcoin", " btc ", "btc/", "/btc"],
        "ETH":   ["ethereum", " eth ", "eth/", "/eth"],
        "BNB":   ["binance coin", " bnb "],
        "SOL":   ["solana", " sol "],
        "ADA":   ["cardano", " ada "],
        "XRP":   ["ripple", " xrp "],
        "DOGE":  ["dogecoin", "doge"],
        "MATIC": ["polygon", "matic"],
        "AVAX":  ["avalanche", " avax "],
        "LINK":  ["chainlink", " link "],
    }

    coin_mentions = {}
    for symbol, patterns in coin_patterns.items():
        count = sum(text_lower.count(p) for p in patterns)
        if count > 0:
            coin_mentions[symbol] = count

    if not coin_mentions:
        return "CRYPTO"

    return max(coin_mentions, key=coin_mentions.get)


def get_sentiment_boost(text: str) -> float:
    """
    Calculate crypto vocabulary boost.
    Returns float between -0.3 and +0.3.
    Used to adjust FinBERT score slightly.
    """
    text_lower = text.lower()
    words      = set(text_lower.split())

    bullish_hits = len(words.intersection(BULLISH_TERMS))
    bearish_hits = len(words.intersection(BEARISH_TERMS))

    total = bullish_hits + bearish_hits
    if total == 0:
        return 0.0

    net   = bullish_hits - bearish_hits
    boost = (net / total) * 0.3

    return round(boost, 4)


def score_to_float(label: str, confidence: float) -> float:
    """
    Convert FinBERT label + confidence to single float.
    positive → +confidence
    negative → -confidence
    neutral  → ~0
    """
    label = label.lower().strip()
    if label == "positive":
        return round(float(confidence), 4)
    elif label == "negative":
        return round(-float(confidence), 4)
    else:
        return round(float(confidence) * 0.05, 4)


def classify_score(score: float) -> str:
    """
    Convert numeric score to sentiment label.
    > 0.3:        BULLISH
    0.1-0.3:      POSITIVE
    -0.1-0.1:     NEUTRAL
    -0.3 to -0.1: NEGATIVE
    < -0.3:       BEARISH
    """
    if score > 0.3:
        return "BULLISH"
    elif score > 0.1:
        return "POSITIVE"
    elif score > -0.1:
        return "NEUTRAL"
    elif score > -0.3:
        return "NEGATIVE"
    else:
        return "BEARISH"


def preprocess_for_lstm(text: str) -> str:
    """
    Additional preprocessing specifically for LSTM.
    More aggressive cleaning than FinBERT.
    """
    text = clean_text(text).lower()

    crypto_slang = {
        "hodl":     "hold long term",
        "rekt":     "lost everything crashed",
        "fud":      "fear uncertainty doubt",
        "wagmi":    "bullish optimistic",
        "ngmi":     "bearish pessimistic",
        "ath":      "all time high record",
        "rug pull": "scam fraud",
        "lfg":      "bullish excited",
    }
    for slang, replacement in crypto_slang.items():
        text = text.replace(slang, replacement)

    text = re.sub(r'[^a-z\s]', ' ', text)
    text = re.sub(r'\s+', ' ', text).strip()
    words = [w for w in text.split() if len(w) > 2]
    return ' '.join(words)
