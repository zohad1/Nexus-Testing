"""
NEXUS FinBERT Sentiment Engine
Primary sentiment model — loaded once on startup.
LSTM model added later after Colab training.
"""
import logging
import numpy as np
from datetime import datetime, timedelta
from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import desc

logger = logging.getLogger("nexus.ai.sentiment")

# ── Global model state ─────────────────────────────────────────
_pipeline     = None
_model_loaded = False
_load_error   = None

# ── LSTM model state (added after Colab) ──────────────────────
_lstm_model     = None
_lstm_tokenizer = None
_lstm_config    = None
_lstm_loaded    = False


def load_finbert() -> bool:
    """Load FinBERT model into memory. Called once on startup."""
    global _pipeline, _model_loaded, _load_error

    if _model_loaded:
        return True

    try:
        from transformers import (
            AutoTokenizer,
            AutoModelForSequenceClassification,
            pipeline,
        )
        import torch

        logger.info("Loading FinBERT sentiment model...")

        MODEL_NAME = "ProsusAI/finbert"
        tokenizer  = AutoTokenizer.from_pretrained(MODEL_NAME)
        model      = AutoModelForSequenceClassification.from_pretrained(MODEL_NAME)

        device = 0 if torch.cuda.is_available() else -1

        _pipeline = pipeline(
            task       = "text-classification",
            model      = model,
            tokenizer  = tokenizer,
            device     = device,
            top_k      = None,
            truncation = True,
            max_length = 512,
        )

        _model_loaded = True
        logger.info("FinBERT loaded successfully")
        return True

    except Exception as e:
        _load_error = str(e)
        logger.error(f"FinBERT load failed: {e}")
        return False


def is_model_loaded() -> bool:
    return _model_loaded


def analyze_text_finbert(text: str) -> Optional[dict]:
    """
    Analyze sentiment of a single text with FinBERT.
    Returns dict with label, score, confidence.
    """
    from ai.text_processor import (
        clean_text,
        get_sentiment_boost,
        score_to_float,
        classify_score,
    )

    if not _model_loaded:
        if not load_finbert():
            return None

    clean = clean_text(text)
    if len(clean) < 5:
        return None

    try:
        results = _pipeline(clean)[0]

        scores_by_label = {r["label"].lower(): r["score"] for r in results}

        pos = scores_by_label.get("positive", 0.0)
        neg = scores_by_label.get("negative", 0.0)
        neu = scores_by_label.get("neutral",  0.0)

        dominant   = max(results, key=lambda x: x["score"])
        base_score = score_to_float(dominant["label"], dominant["score"])

        vocab_boost  = get_sentiment_boost(text)
        final_score  = float(np.clip(base_score + (0.2 * vocab_boost), -1.0, 1.0))
        label        = classify_score(final_score)
        confidence   = max(pos, neg, neu)

        return {
            "label":      label,
            "score":      round(final_score,      4),
            "confidence": round(float(confidence), 4),
            "positive":   round(float(pos),        4),
            "negative":   round(float(neg),        4),
            "neutral":    round(float(neu),        4),
            "model":      "finbert",
        }

    except Exception as e:
        logger.error(f"FinBERT inference error: {e}")
        return None


def analyze_text_lstm(text: str) -> Optional[dict]:
    """
    Analyze sentiment with trained LSTM model.
    Only available after Colab training and integration.
    Returns None if LSTM not loaded yet.
    """
    global _lstm_model, _lstm_tokenizer, _lstm_config, _lstm_loaded

    if not _lstm_loaded:
        return None

    try:
        from ai.text_processor import preprocess_for_lstm
        import json

        clean = preprocess_for_lstm(text)
        if not clean:
            return None

        max_len = _lstm_config.get("max_seq_length", 64)

        from tensorflow.keras.preprocessing.text import tokenizer_from_json
        from tensorflow.keras.preprocessing.sequence import pad_sequences

        tok    = tokenizer_from_json(_lstm_tokenizer)
        seq    = tok.texts_to_sequences([clean])
        padded = pad_sequences(seq, maxlen=max_len, padding="post")
        pred   = _lstm_model.predict(padded, verbose=0)[0]

        idx     = int(np.argmax(pred))
        classes = ["BEARISH", "NEUTRAL", "BULLISH"]
        conf    = float(pred[idx])
        score   = float(pred[2] - pred[0])

        from ai.text_processor import classify_score
        label = classify_score(score)

        return {
            "label":      label,
            "score":      round(score,        4),
            "confidence": round(conf,         4),
            "bearish":    round(float(pred[0]), 4),
            "neutral":    round(float(pred[1]), 4),
            "bullish":    round(float(pred[2]), 4),
            "model":      "lstm",
        }

    except Exception as e:
        logger.error(f"LSTM inference error: {e}")
        return None


def analyze_text(text: str) -> Optional[dict]:
    """
    Main sentiment analysis function.
    Uses ensemble of FinBERT + LSTM if LSTM available.
    Falls back to FinBERT only if LSTM not loaded.
    """
    finbert_result = analyze_text_finbert(text)

    if finbert_result is None:
        return None

    lstm_result = analyze_text_lstm(text)

    if lstm_result is None:
        finbert_result["ensemble"] = False
        return finbert_result

    # Ensemble: FinBERT 60% + LSTM 40%
    combined_score = (
        finbert_result["score"] * 0.60 +
        lstm_result["score"]    * 0.40
    )
    combined_score = float(np.clip(combined_score, -1.0, 1.0))

    from ai.text_processor import classify_score
    combined_label = classify_score(combined_score)

    return {
        "label":         combined_label,
        "score":         round(combined_score, 4),
        "confidence":    round(max(finbert_result["confidence"], lstm_result["confidence"]), 4),
        "finbert_score": finbert_result["score"],
        "lstm_score":    lstm_result["score"],
        "ensemble":      True,
        "model":         "finbert+lstm",
    }


def process_unanalyzed_articles(db: Session) -> dict:
    """
    Process all unanalyzed news articles with sentiment.
    Called by scheduler every 20 minutes.
    """
    from models.news import NewsArticle
    from ai.text_processor import extract_coin_from_text

    if not _model_loaded:
        if not load_finbert():
            return {"status": "error", "message": "FinBERT not loaded", "processed": 0}

    articles = db.query(NewsArticle).filter(
        NewsArticle.processed == 0
    ).order_by(desc(NewsArticle.published_at)).limit(100).all()

    if not articles:
        return {"status": "success", "processed": 0, "message": "No unprocessed articles"}

    logger.info(f"Processing {len(articles)} articles...")

    processed = 0
    errors    = 0

    for article in articles:
        try:
            text   = article.title or ""
            result = analyze_text(text)

            if result is None:
                article.processed = -1
                errors += 1
                continue

            article.sentiment_label = result["label"]
            article.sentiment_score = result["score"]
            article.processed       = 1

            if not article.coin or article.coin == "CRYPTO":
                article.coin = extract_coin_from_text(text)

            processed += 1

        except Exception as e:
            logger.error(f"Article {article.id} error: {e}")
            article.processed = -1
            errors += 1

    try:
        db.commit()
    except Exception as e:
        logger.error(f"DB commit error: {e}")
        db.rollback()

    logger.info(f"Sentiment done: {processed} processed, {errors} errors")

    return {
        "status":    "success",
        "processed": processed,
        "errors":    errors,
        "total":     len(articles),
    }


def get_sentiment_scores(db: Session) -> list:
    """
    Get aggregated sentiment per coin for last 24h.
    Used by Sentiment page and AI Signals.
    """
    from models.news import NewsArticle
    from ai.text_processor import classify_score

    coins      = ["BTC","ETH","BNB","SOL","ADA","XRP","DOGE","MATIC","AVAX","LINK"]
    cutoff_24h = datetime.utcnow() - timedelta(hours=24)
    cutoff_7d  = datetime.utcnow() - timedelta(days=7)
    results    = []

    for coin in coins:
        articles = db.query(NewsArticle).filter(
            NewsArticle.coin         == coin,
            NewsArticle.processed    == 1,
            NewsArticle.published_at >= cutoff_24h,
        ).all()

        period = "24h"
        if not articles:
            articles = db.query(NewsArticle).filter(
                NewsArticle.coin         == coin,
                NewsArticle.processed    == 1,
                NewsArticle.published_at >= cutoff_7d,
            ).all()
            period = "7d"

        if not articles:
            results.append({
                "coin":              coin,
                "sentiment_label":   "NEUTRAL",
                "sentiment_score":   0.0,
                "articles_analyzed": 0,
                "bullish_count":     0,
                "bearish_count":     0,
                "neutral_count":     0,
                "confidence":        0.0,
                "period":            "24h",
            })
            continue

        scores  = [float(a.sentiment_score) for a in articles if a.sentiment_score is not None]
        avg     = float(np.mean(scores)) if scores else 0.0
        label   = classify_score(avg)

        bullish = sum(1 for a in articles if a.sentiment_label in ["BULLISH", "POSITIVE"])
        bearish = sum(1 for a in articles if a.sentiment_label in ["BEARISH", "NEGATIVE"])
        neutral = sum(1 for a in articles if a.sentiment_label == "NEUTRAL")
        total   = len(articles)

        results.append({
            "coin":              coin,
            "sentiment_label":   label,
            "sentiment_score":   round(avg, 4),
            "articles_analyzed": total,
            "bullish_count":     bullish,
            "bearish_count":     bearish,
            "neutral_count":     neutral,
            "confidence":        round(max(bullish, bearish, neutral) / total, 4) if total > 0 else 0.0,
            "period":            period,
        })

    return results


def get_coin_news_with_sentiment(
    db:    Session,
    coin:  str,
    limit: int = 20,
) -> list:
    """Get recent news with sentiment for a coin."""
    from models.news import NewsArticle

    articles = db.query(NewsArticle).filter(
        NewsArticle.coin      == coin.upper(),
        NewsArticle.processed == 1,
    ).order_by(desc(NewsArticle.published_at)).limit(limit).all()

    return [{
        "id":              a.id,
        "title":           a.title,
        "url":             a.url,
        "source":          a.source,
        "coin":            a.coin,
        "sentiment_label": a.sentiment_label or "NEUTRAL",
        "sentiment_score": float(a.sentiment_score or 0),
        "published_at":    a.published_at.isoformat() if a.published_at else None,
    } for a in articles]


def get_model_status() -> dict:
    """Get sentiment model status for admin panel."""
    return {
        "finbert": {
            "model":  "ProsusAI/finbert",
            "status": "active" if _model_loaded else "not_loaded",
            "loaded": _model_loaded,
            "error":  _load_error,
        },
        "lstm": {
            "model":  "NEXUS Custom LSTM",
            "status": "active" if _lstm_loaded else "not_trained",
            "loaded": _lstm_loaded,
            "note":   "Train on Google Colab then integrate",
        },
        "ensemble": {
            "active":  _model_loaded and _lstm_loaded,
            "weights": "FinBERT 60% + LSTM 40%",
        },
    }


def load_lstm_model() -> bool:
    """
    Load trained LSTM model from disk.
    Called after Colab training is complete
    and model files are in Backend/ai/models/.
    """
    global _lstm_model, _lstm_tokenizer, _lstm_config, _lstm_loaded

    import os
    models_dir = os.path.join(
        os.path.dirname(os.path.abspath(__file__)),
        "models"
    )

    model_path     = os.path.join(models_dir, "nexus_lstm_sentiment.h5")
    tokenizer_path = os.path.join(models_dir, "nexus_lstm_tokenizer.json")
    config_path    = os.path.join(models_dir, "nexus_lstm_config.json")

    if not all(os.path.exists(p) for p in [model_path, tokenizer_path, config_path]):
        logger.info("LSTM model files not found — skipping LSTM load")
        return False

    try:
        import json
        import tensorflow as tf

        logger.info("Loading LSTM sentiment model...")

        _lstm_model = tf.keras.models.load_model(model_path)

        with open(tokenizer_path) as f:
            _lstm_tokenizer = json.load(f)

        with open(config_path) as f:
            _lstm_config = json.load(f)

        _lstm_loaded = True
        acc = _lstm_config.get("test_accuracy", 0)
        logger.info(f"LSTM loaded successfully (accuracy: {acc*100:.1f}%)")
        return True

    except Exception as e:
        logger.error(f"LSTM load failed: {e}")
        return False
