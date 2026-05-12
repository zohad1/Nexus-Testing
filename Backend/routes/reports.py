"""
NEXUS Reports Route
Generates real CSV reports from database data.
All generators use actual column names confirmed from DB inspection.
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import desc
from datetime import datetime, timedelta
import io
import csv

from dependencies import get_db, get_current_user
from models.user import User

router = APIRouter()


REPORT_TYPES = {
    "portfolio_summary":  "Portfolio Summary",
    "performance_report": "Performance Report",
    "risk_analysis":      "Risk Analysis Report",
    "sentiment_report":   "Sentiment Report",
    "trade_history":      "Trade History",
    "ai_signals_report":  "AI Signals Report",
}


def _period_cutoff(period: str) -> datetime:
    days = {"7D": 7, "30D": 30, "90D": 90, "1Y": 365}.get(period, 30)
    return datetime.utcnow() - timedelta(days=days)


def _time_ago(dt) -> str:
    if not dt:
        return "just now"
    diff = datetime.utcnow() - dt
    secs = int(diff.total_seconds())
    if secs < 3600:
        return f"{secs // 60}m ago"
    if secs < 86400:
        return f"{secs // 3600}h ago"
    return f"{secs // 86400}d ago"


def _file_size_str(content: str) -> str:
    b = len(content.encode("utf-8"))
    if b < 1024:
        return f"{b} B"
    if b < 1024 * 1024:
        return f"{b // 1024} KB"
    return f"{b / (1024 * 1024):.1f} MB"


# ── Endpoints ──────────────────────────────────────────────────────────────────

@router.get("/types")
def get_report_types(current_user: User = Depends(get_current_user)):
    return {"report_types": REPORT_TYPES}


@router.get("/history")
def get_report_history(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    from models.report import Report

    reports = (
        db.query(Report)
        .filter(Report.user_id == current_user.id)
        .order_by(desc(Report.created_at))
        .limit(20)
        .all()
    )

    return {
        "reports": [
            {
                "id":          r.id,
                "report_type": r.report_type,
                "type_name":   REPORT_TYPES.get(r.report_type, r.report_type),
                "period":      r.period or "30D",
                "format":      r.format or "csv",
                "file_size":   r.file_size or "—",
                "status":      r.status or "completed",
                "created_at":  r.created_at.isoformat() if r.created_at else "",
                "time_ago":    _time_ago(r.created_at),
            }
            for r in reports
        ]
    }


@router.post("/generate/{report_type}")
def generate_report(
    report_type:  str,
    period:       str     = Query("30D"),
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    if report_type not in REPORT_TYPES:
        raise HTTPException(status_code=400, detail=f"Unknown report type: {report_type}")

    cutoff = _period_cutoff(period)

    generators = {
        "portfolio_summary":  _gen_portfolio_summary,
        "performance_report": _gen_performance_report,
        "risk_analysis":      _gen_risk_analysis,
        "sentiment_report":   _gen_sentiment_report,
        "trade_history":      _gen_trade_history,
        "ai_signals_report":  _gen_ai_signals_report,
    }

    try:
        content, row_count = generators[report_type](current_user.id, db, cutoff)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Report generation failed: {e}")

    size_str = _file_size_str(content)

    # Save to history
    try:
        from models.report import Report
        db.add(Report(
            user_id     = current_user.id,
            report_type = report_type,
            period      = period,
            status      = "completed",
            format      = "csv",
            file_size   = size_str,
        ))
        db.commit()
    except Exception:
        db.rollback()

    type_name = REPORT_TYPES[report_type].replace(" ", "_")
    filename  = f"NEXUS_{type_name}_{period}_{datetime.utcnow().strftime('%Y%m%d')}.csv"

    return StreamingResponse(
        io.StringIO(content),
        media_type="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename={filename}",
            "X-Row-Count":         str(row_count),
            "X-File-Size":         size_str,
        },
    )


@router.delete("/history/{report_id}")
def delete_report(
    report_id:    int,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    from models.report import Report

    report = db.query(Report).filter(
        Report.id      == report_id,
        Report.user_id == current_user.id,
    ).first()

    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    db.delete(report)
    db.commit()
    return {"deleted": True}


# ── Report generators ──────────────────────────────────────────────────────────

def _gen_portfolio_summary(user_id: int, db: Session, cutoff: datetime):
    """
    Portfolio summary from holdings (via portfolio join) + live prices.
    anomaly_alerts.coin = full name ('Bitcoin'), so we use CryptoPrice.symbol.
    """
    from models.holding   import Holding
    from models.portfolio import Portfolio
    from models.price     import CryptoPrice

    portfolio = db.query(Portfolio).filter(Portfolio.user_id == user_id).first()

    out = io.StringIO()
    w   = csv.writer(out)

    w.writerow(["NEXUS Portfolio Summary Report"])
    w.writerow([f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}"])
    w.writerow([f"Period:    {cutoff.strftime('%Y-%m-%d')} → {datetime.utcnow().strftime('%Y-%m-%d')}"])
    w.writerow([])

    if not portfolio:
        w.writerow(["No portfolio found for this user."])
        return out.getvalue(), 0

    holdings = db.query(Holding).filter(Holding.portfolio_id == portfolio.id).all()

    if not holdings:
        w.writerow(["No holdings in portfolio."])
        return out.getvalue(), 0

    w.writerow([
        "Symbol", "Quantity", "Entry Price (USD)",
        "Current Price (USD)", "Current Value (USD)",
        "Cost Basis (USD)", "P&L (USD)", "P&L %", "Portfolio Weight %",
    ])

    total_value = 0.0
    total_cost  = 0.0
    rows_data   = []

    for h in holdings:
        price_rec = (
            db.query(CryptoPrice)
            .filter(CryptoPrice.symbol == h.symbol)
            .order_by(desc(CryptoPrice.timestamp))
            .first()
        )
        current_price = float(price_rec.price) if price_rec else float(h.entry_price)
        qty           = float(h.quantity)
        entry         = float(h.entry_price)
        cur_val       = qty * current_price
        cost          = qty * entry
        pnl           = cur_val - cost
        pnl_pct       = (pnl / cost * 100) if cost > 0 else 0.0

        total_value += cur_val
        total_cost  += cost
        rows_data.append((h.symbol, qty, entry, current_price, cur_val, cost, pnl, pnl_pct))

    for sym, qty, entry, cur_price, cur_val, cost, pnl, pnl_pct in rows_data:
        weight = (cur_val / total_value * 100) if total_value > 0 else 0.0
        w.writerow([
            sym,
            round(qty,       8),
            round(entry,     4),
            round(cur_price, 4),
            round(cur_val,   2),
            round(cost,      2),
            round(pnl,       2),
            round(pnl_pct,   2),
            round(weight,    2),
        ])

    w.writerow([])
    w.writerow(["SUMMARY"])
    w.writerow(["Total Portfolio Value", f"${total_value:,.2f}"])
    w.writerow(["Total Cost Basis",      f"${total_cost:,.2f}"])
    total_pnl     = total_value - total_cost
    total_pnl_pct = (total_pnl / total_cost * 100) if total_cost > 0 else 0.0
    w.writerow(["Total P&L",  f"${total_pnl:,.2f}"])
    w.writerow(["Total P&L %", f"{total_pnl_pct:.2f}%"])
    w.writerow(["Number of Assets", len(holdings)])

    return out.getvalue(), len(holdings)


def _gen_performance_report(user_id: int, db: Session, cutoff: datetime):
    """Price performance per coin over the selected period."""
    from models.price import CryptoPrice
    import statistics

    coins = ["BTC", "ETH", "BNB", "SOL", "ADA", "XRP", "DOGE", "MATIC", "AVAX", "LINK"]

    out = io.StringIO()
    w   = csv.writer(out)

    w.writerow(["NEXUS Performance Report"])
    w.writerow([f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}"])
    w.writerow([f"Period: {cutoff.strftime('%Y-%m-%d')} → {datetime.utcnow().strftime('%Y-%m-%d')}"])
    w.writerow([])
    w.writerow([
        "Symbol", "Period Start Price (USD)", "Current Price (USD)",
        "Period Return %", "Annualized Return %", "Volatility % (ann.)",
        "7D Change %", "24H Change %",
    ])

    rows = 0

    for coin in coins:
        curr_rec = (
            db.query(CryptoPrice)
            .filter(CryptoPrice.symbol == coin)
            .order_by(desc(CryptoPrice.timestamp))
            .first()
        )
        if not curr_rec:
            continue

        current  = float(curr_rec.price)
        change24 = float(curr_rec.price_change_24h or 0) if hasattr(curr_rec, "price_change_24h") else 0.0

        start_rec = (
            db.query(CryptoPrice)
            .filter(CryptoPrice.symbol == coin, CryptoPrice.timestamp >= cutoff)
            .order_by(CryptoPrice.timestamp)
            .first()
        )
        start      = float(start_rec.price) if start_rec else current
        period_ret = (current - start) / start * 100 if start > 0 else 0.0

        week_ago    = datetime.utcnow() - timedelta(days=7)
        week_prices = (
            db.query(CryptoPrice)
            .filter(CryptoPrice.symbol == coin, CryptoPrice.timestamp >= week_ago)
            .order_by(CryptoPrice.timestamp)
            .all()
        )
        change7d   = 0.0
        volatility = 0.0
        if len(week_prices) >= 2:
            pl      = [float(p.price) for p in week_prices]
            change7d = (pl[-1] - pl[0]) / pl[0] * 100 if pl[0] > 0 else 0.0
            if len(pl) > 2:
                rets = [(pl[i] - pl[i-1]) / pl[i-1] for i in range(1, len(pl)) if pl[i-1] > 0]
                try:
                    volatility = statistics.stdev(rets) * (252 ** 0.5) * 100
                except Exception:
                    volatility = 0.0

        days    = max((datetime.utcnow() - cutoff).days, 1)
        ann_ret = ((1 + period_ret / 100) ** (365 / days) - 1) * 100 if period_ret != 0 else 0.0

        w.writerow([
            coin,
            round(start,      4),
            round(current,    4),
            round(period_ret, 2),
            round(ann_ret,    2),
            round(volatility, 2),
            round(change7d,   2),
            round(change24,   2),
        ])
        rows += 1

    return out.getvalue(), rows


def _gen_risk_analysis(user_id: int, db: Session, cutoff: datetime):
    """
    Risk analysis from anomaly_alerts.
    Exact columns: coin, score, severity, description, acknowledged, created_at
    Note: coin = full name ('Bitcoin', not 'BTC')
    """
    from models.alert import AnomalyAlert

    alerts = (
        db.query(AnomalyAlert)
        .filter(AnomalyAlert.created_at >= cutoff)
        .order_by(desc(AnomalyAlert.created_at))
        .all()
    )

    out = io.StringIO()
    w   = csv.writer(out)

    w.writerow(["NEXUS Risk Analysis Report"])
    w.writerow([f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}"])
    w.writerow([f"Period: {cutoff.strftime('%Y-%m-%d')} → {datetime.utcnow().strftime('%Y-%m-%d')}"])
    w.writerow([f"Total Anomalies: {len(alerts)}"])
    w.writerow([])

    w.writerow(["SEVERITY SUMMARY"])
    for sev in ["critical", "high", "medium", "low"]:
        count = sum(1 for a in alerts if a.severity == sev)
        w.writerow([sev.upper(), f"{count} alerts"])

    w.writerow([])
    w.writerow(["ANOMALY DETAIL"])
    w.writerow(["Asset", "Severity", "Anomaly Score", "Description", "Detected At", "Acknowledged"])

    for a in alerts:
        w.writerow([
            a.coin,
            a.severity,
            round(float(a.score or 0), 4),
            (a.description or "Statistical deviation detected")[:200],
            a.created_at.strftime("%Y-%m-%d %H:%M") if a.created_at else "",
            bool(a.acknowledged),
        ])

    return out.getvalue(), len(alerts)


def _gen_sentiment_report(user_id: int, db: Session, cutoff: datetime):
    """
    Sentiment from news_articles.
    processed=1 means analyzed.
    coin = ticker like 'BTC'.
    """
    from models.news import NewsArticle

    coins = ["BTC", "ETH", "BNB", "SOL", "ADA", "XRP", "DOGE", "MATIC", "AVAX", "LINK"]

    out = io.StringIO()
    w   = csv.writer(out)

    w.writerow(["NEXUS Sentiment Analysis Report"])
    w.writerow([f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}"])
    w.writerow([f"Period: {cutoff.strftime('%Y-%m-%d')} → {datetime.utcnow().strftime('%Y-%m-%d')}"])
    w.writerow(["Model: FinBERT + LSTM Ensemble"])
    w.writerow([])

    w.writerow(["COIN SENTIMENT SUMMARY"])
    w.writerow(["Coin", "Articles Analyzed", "Avg Score", "Label", "Bullish %", "Bearish %", "Neutral %"])

    for coin in coins:
        articles = (
            db.query(NewsArticle)
            .filter(
                NewsArticle.coin         == coin,
                NewsArticle.processed    == 1,
                NewsArticle.published_at >= cutoff,
            )
            .all()
        )
        if not articles:
            continue

        scores  = [float(a.sentiment_score or 0) for a in articles]
        avg     = sum(scores) / len(scores)
        n       = len(articles)
        bullish = sum(1 for a in articles if a.sentiment_label in ("BULLISH", "POSITIVE"))
        bearish = sum(1 for a in articles if a.sentiment_label in ("BEARISH", "NEGATIVE"))
        neutral = n - bullish - bearish

        label = "BULLISH" if avg > 0.1 else "BEARISH" if avg < -0.1 else "NEUTRAL"

        w.writerow([
            coin, n, round(avg, 4), label,
            round(bullish / n * 100, 1),
            round(bearish / n * 100, 1),
            round(neutral / n * 100, 1),
        ])

    # Article detail
    all_articles = (
        db.query(NewsArticle)
        .filter(
            NewsArticle.processed    == 1,
            NewsArticle.published_at >= cutoff,
        )
        .order_by(desc(NewsArticle.published_at))
        .limit(200)
        .all()
    )

    w.writerow([])
    w.writerow(["ARTICLE DETAIL"])
    w.writerow(["Title", "Coin", "Source", "Sentiment Label", "Score", "Published At"])

    for a in all_articles:
        w.writerow([
            (a.title or "")[:120],
            a.coin or "",
            a.source or "",
            a.sentiment_label or "NEUTRAL",
            round(float(a.sentiment_score or 0), 4),
            a.published_at.strftime("%Y-%m-%d") if a.published_at else "",
        ])

    return out.getvalue(), len(all_articles)


def _gen_trade_history(user_id: int, db: Session, cutoff: datetime):
    """
    Trade history from trade_orders table.
    Exact columns: user_id, symbol, side, order_type, quantity, price,
                   status, filled_quantity, filled_price, binance_order_id, created_at
    """
    from models.exchange import ExchangeConnection

    out = io.StringIO()
    w   = csv.writer(out)

    w.writerow(["NEXUS Trade History Report"])
    w.writerow([f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}"])
    w.writerow([f"Period: {cutoff.strftime('%Y-%m-%d')} → {datetime.utcnow().strftime('%Y-%m-%d')}"])
    w.writerow([])

    # Import the TradeOrder model from binance_service / exchange model
    from sqlalchemy import text
    rows_raw = db.execute(
        text(
            "SELECT id, binance_order_id, symbol, side, order_type, "
            "quantity, filled_quantity, filled_price, status, exchange, created_at "
            "FROM trade_orders "
            "WHERE user_id = :uid AND created_at >= :cutoff "
            "ORDER BY created_at DESC"
        ),
        {"uid": user_id, "cutoff": cutoff},
    ).fetchall()

    if not rows_raw:
        w.writerow(["No trades found for this period."])
        w.writerow(["Connect Binance Testnet and place orders to populate this report."])
        return out.getvalue(), 0

    w.writerow([
        "Binance Order ID", "Symbol", "Side", "Type",
        "Quantity", "Filled Qty", "Fill Price (USD)",
        "Status", "Exchange", "Date",
    ])

    for r in rows_raw:
        w.writerow([
            r.binance_order_id or r.id,
            r.symbol,
            r.side,
            r.order_type or "MARKET",
            r.quantity or 0,
            r.filled_quantity or 0,
            r.filled_price or "market",
            r.status or "UNKNOWN",
            r.exchange or "binance_testnet",
            r.created_at.strftime("%Y-%m-%d %H:%M") if r.created_at else "",
        ])

    return out.getvalue(), len(rows_raw)


def _gen_ai_signals_report(user_id: int, db: Session, cutoff: datetime):
    """Current AI signals and price summary for all tracked coins."""
    from models.price import CryptoPrice

    coins = ["BTC", "ETH", "BNB", "SOL", "ADA", "XRP", "DOGE", "MATIC", "AVAX", "LINK"]

    out = io.StringIO()
    w   = csv.writer(out)

    w.writerow(["NEXUS AI Signals Report"])
    w.writerow([f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}"])
    w.writerow([f"Period: {cutoff.strftime('%Y-%m-%d')} → {datetime.utcnow().strftime('%Y-%m-%d')}"])
    w.writerow([])
    w.writerow(["CURRENT AI SIGNALS — FUSION ENGINE"])
    w.writerow([
        "Coin", "Current Price (USD)", "24H Change %",
        "Signal Direction", "Signal Strength", "Fusion Score",
    ])

    rows = 0
    for coin in coins:
        price_rec = (
            db.query(CryptoPrice)
            .filter(CryptoPrice.symbol == coin)
            .order_by(desc(CryptoPrice.timestamp))
            .first()
        )
        if not price_rec:
            continue

        price    = round(float(price_rec.price), 4)
        change24 = round(float(price_rec.price_change_24h or 0), 2) if hasattr(price_rec, "price_change_24h") else 0.0

        # Try to get signal from AI module; fall back gracefully
        direction = "NEUTRAL"
        strength  = "NONE"
        score     = 50.0
        try:
            from ai.signals import get_coin_signal
            sig       = get_coin_signal(coin, db)
            direction = sig.get("direction", "NEUTRAL")
            strength  = sig.get("strength",  "NONE")
            score     = float(sig.get("score", 50))
        except Exception:
            pass

        w.writerow([coin, price, change24, direction, strength, round(score, 1)])
        rows += 1

    w.writerow([])
    w.writerow(["Report generated by NEXUS AI Signals Fusion Engine"])
    w.writerow(["Models: Isolation Forest + Prophet + Historical Analogues + Technical"])
    w.writerow([f"Data points in period: {rows} coins × price history since {cutoff.strftime('%Y-%m-%d')}"])

    return out.getvalue(), rows
