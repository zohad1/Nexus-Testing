import logging
import traceback
from contextlib import asynccontextmanager

from core.logging_config import setup_logging, get_logger
setup_logging(log_level="INFO")
logger = get_logger("api")

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from middleware.audit_middleware import AuditMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from starlette.middleware.base import BaseHTTPMiddleware

from config import settings

limiter = Limiter(key_func=get_remote_address)

try:
    from data.scheduler import start_scheduler, stop_scheduler
except Exception as e:
    print(f"Warning: could not load scheduler  - {e}")
    start_scheduler = None
    stop_scheduler  = None


# ── CHANGE 1: Security headers ────────────────────────────────────────────────
class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"]  = "nosniff"
        response.headers["X-Frame-Options"]          = "DENY"
        response.headers["X-XSS-Protection"]        = "1; mode=block"
        response.headers["Referrer-Policy"]          = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"]       = "camera=(), microphone=(), geolocation=()"
        response.headers["Cache-Control"]            = "no-store, no-cache, must-revalidate"
        response.headers["Pragma"]                   = "no-cache"
        return response


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # ── Startup ───────────────────────────────────────────────
    logger.info("NEXUS API v1.0.0 starting up")
    print("NEXUS API starting up...")

    if start_scheduler:
        try:
            scheduler = start_scheduler()
            _app.state.scheduler = scheduler
            print("Scheduler started successfully")
        except Exception as e:
            print(f"Scheduler startup error: {e}")

    try:
        print("Fetching initial prices...")
        from data.fetch_prices import fetch_and_store
        result = fetch_and_store()
        print(f"Initial prices fetched: {result}")
    except Exception as e:
        print(f"Initial price fetch failed: {e}")

    # Load FinBERT in background thread — do not block startup
    def load_models_background():
        try:
            logger.info("Loading FinBERT model...")
            from ai.sentiment import load_finbert, load_lstm_model
            finbert_ok = load_finbert()
            if finbert_ok:
                logger.info("FinBERT loaded and ready")
            else:
                logger.warning("FinBERT failed to load")
            lstm_ok = load_lstm_model()
            if lstm_ok:
                logger.info("LSTM model loaded (ensemble active)")
            else:
                logger.info("LSTM not available — using FinBERT only")
        except Exception as e:
            logger.error(f"Sentiment model error: {e}")

    import threading
    model_thread = threading.Thread(target=load_models_background, daemon=True)
    model_thread.start()

    # Initialize RAG engine in background
    def init_rag_background():
        try:
            logger.info("Initializing RAG engine...")
            from ai.rag.rag_engine import initialize_rag
            success = initialize_rag()
            if success:
                logger.info("RAG engine ready")
            else:
                logger.warning("RAG engine failed to initialize")
        except Exception as e:
            logger.error(f"RAG init error: {e}")

    rag_thread = threading.Thread(target=init_rag_background, daemon=True)
    rag_thread.start()

    print("NEXUS API ready.")
    yield

    # ── Shutdown ──────────────────────────────────────────────
    if stop_scheduler:
        stop_scheduler()
    print("NEXUS API shut down cleanly.")


# ── CHANGE 3: FastAPI app metadata ────────────────────────────────────────────
app = FastAPI(
    title       = "NEXUS API",
    description = "AI-Powered Cryptocurrency Investment Intelligence Platform",
    version     = "1.0.0",
    docs_url    = "/docs",
    redoc_url   = "/redoc",
    lifespan    = lifespan,
    openapi_tags = [
        {"name": "Auth",               "description": "Authentication and registration"},
        {"name": "Verification",       "description": "Email and SMS verification"},
        {"name": "Prices",             "description": "Live cryptocurrency prices"},
        {"name": "Sentiment",          "description": "AI sentiment analysis"},
        {"name": "Anomaly",            "description": "Isolation Forest anomaly detection"},
        {"name": "Forecast",           "description": "Prophet price forecasting"},
        {"name": "Portfolio",          "description": "Portfolio management and optimization"},
        {"name": "Technical Analysis", "description": "OHLCV data and technical indicators"},
        {"name": "Users",              "description": "User management"},
        {"name": "Admin",              "description": "Admin panel endpoints"},
        {"name": "Health",             "description": "System health and status"},
        {"name": "Plan Upgrade",            "description": "Plan upgrade requests and admin review"},
        {"name": "Portfolio Optimization",  "description": "Markowitz MPT portfolio optimization"},
        {"name": "Decision Engine",         "description": "Historical analogues trade analysis"},
        {"name": "AI Signals",              "description": "Multi-model AI fusion trading signals"},
        {"name": "RAG Chatbot",             "description": "GROQ + RAG technical indicator chatbot"},
        {"name": "Enterprise",              "description": "Enterprise inquiry form and email notifications"},
        {"name": "Payments",                "description": "Stripe payment integration for plan upgrades"},
        {"name": "Notification Preferences", "description": "Per-user notification preferences and quiet hours"},
    ],
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        # Vite dev servers — covers any port Vite auto-assigns
        *[f"http://localhost:{p}" for p in range(5173, 5200)],
        *[f"http://127.0.0.1:{p}" for p in range(5173, 5200)],
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["*"],
)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(AuditMiddleware)


# ── CHANGE 2: Global exception handlers ───────────────────────────────────────
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = []
    for error in exc.errors():
        field = " -> ".join(str(loc) for loc in error["loc"] if loc != "body")
        errors.append({
            "field":   field,
            "message": error["msg"],
        })
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Validation failed",
            "errors": errors,
        }
    )

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(
        f"Unhandled error on {request.method} {request.url.path}: "
        f"{type(exc).__name__}: {exc}\n{traceback.format_exc()}"
    )
    return JSONResponse(
        status_code=500,
        content={
            "detail": "An internal server error occurred. Please try again later."
        }
    )


# ── Routers ───────────────────────────────────────────────────────────────────
try:
    from routes import auth
    app.include_router(auth.router, prefix="/auth", tags=["Auth"])
except Exception as e:
    import traceback
    print(f"Warning: could not load auth router  - {e}")
    traceback.print_exc()

try:
    from routes import prices
    app.include_router(prices.router, prefix="/prices", tags=["Prices"])
except Exception as e:
    print(f"Warning: could not load prices router  - {e}")

try:
    from routes import sentiment
    app.include_router(sentiment.router, prefix="/sentiment", tags=["Sentiment"])
except Exception as e:
    print(f"Warning: could not load sentiment router  - {e}")

try:
    from routes import anomaly
    app.include_router(anomaly.router, prefix="/anomaly", tags=["Anomaly"])
except Exception as e:
    print(f"Warning: could not load anomaly router  - {e}")

try:
    from routes import forecast
    app.include_router(forecast.router, prefix="/forecast", tags=["Forecast"])
except Exception as e:
    print(f"Warning: could not load forecast router  - {e}")

try:
    from routes import portfolio
    app.include_router(portfolio.router, prefix="/portfolio", tags=["Portfolio"])
except Exception as e:
    print(f"Warning: could not load portfolio router  - {e}")

try:
    from routes import users
    app.include_router(users.router, prefix="/users", tags=["Users"])
except Exception as e:
    print(f"Warning: could not load users router  - {e}")

try:
    from routes import payments
    app.include_router(payments.router, prefix="/payments", tags=["Payments"])
except Exception as e:
    print(f"Warning: could not load payments router  - {e}")

try:
    from routes import verification
    app.include_router(verification.router, prefix="/verification", tags=["Verification"])
except Exception as e:
    print(f"Warning: could not load verification router  - {e}")

try:
    from routes import technical
    app.include_router(technical.router, prefix="/technical", tags=["Technical Analysis"])
except Exception as e:
    print(f"Warning: could not load technical router - {e}")

try:
    from routes import admin
    app.include_router(admin.router, prefix="/admin", tags=["Admin"])
except Exception as e:
    print(f"Warning: could not load admin router - {e}")

try:
    from routes import exchange
    app.include_router(exchange.router, prefix="/exchange", tags=["Exchange"])
except Exception as e:
    print(f"Warning: could not load exchange router - {e}")

try:
    from routes import upgrade
    app.include_router(upgrade.router, prefix="/upgrade", tags=["Plan Upgrade"])
except Exception as e:
    print(f"Warning: could not load upgrade router - {e}")

try:
    from routes import optimization
    app.include_router(optimization.router, prefix="/optimization", tags=["Portfolio Optimization"])
except Exception as e:
    print(f"Warning: could not load optimization router - {e}")

try:
    from routes import decision
    app.include_router(decision.router, prefix="/decision", tags=["Decision Engine"])
except Exception as e:
    print(f"Warning: could not load decision router - {e}")

try:
    from routes import signals
    app.include_router(signals.router, prefix="/signals", tags=["AI Signals"])
except Exception as e:
    print(f"Warning: could not load signals router - {e}")

try:
    from routes import chatbot
    app.include_router(chatbot.router, prefix="/chatbot", tags=["RAG Chatbot"])
except Exception as e:
    print(f"Warning: could not load chatbot router - {e}")

try:
    from routes import enterprise
    app.include_router(enterprise.router, prefix="/enterprise", tags=["Enterprise"])
except Exception as e:
    print(f"Warning: could not load enterprise router - {e}")

try:
    from routes import notifications
    app.include_router(notifications.router, prefix="/notifications", tags=["Notifications"])
except Exception as e:
    print(f"Warning: could not load notifications router - {e}")

try:
    from routes import reports
    app.include_router(reports.router, prefix="/reports", tags=["Reports"])
except Exception as e:
    print(f"Warning: could not load reports router - {e}")

try:
    from routes import security
    app.include_router(security.router, prefix="/security", tags=["Security"])
except Exception as e:
    print(f"Warning: could not load security router - {e}")

try:
    from routes import notification_prefs
    app.include_router(notification_prefs.router, prefix="/notification-prefs", tags=["Notification Preferences"])
except Exception as e:
    print(f"Warning: could not load notification_prefs router - {e}")

try:
    from routes import alert_config
    app.include_router(alert_config.router, prefix="/alert-config", tags=["Alert Configuration"])
except Exception as e:
    print(f"Warning: could not load alert_config router - {e}")


# ── Health endpoints ──────────────────────────────────────────────────────────
@app.get("/status", tags=["Health"])
def system_status():
    """Get system status including scheduler, DB, and AI model health."""
    from data.scheduler import get_scheduler_status
    from database import engine
    from sqlalchemy import text
    from ai.sentiment import get_model_status as get_sentiment_status
    from ai.anomaly import get_model_status as get_anomaly_status

    try:
        with engine.connect() as conn:
            price_count = conn.execute(text("SELECT COUNT(*) FROM crypto_prices")).scalar()
        db_status = "healthy"
    except Exception as e:
        price_count = 0
        db_status   = f"error: {str(e)}"

    return {
        "api":          "NEXUS v1.0.0",
        "status":       "running",
        "database":     db_status,
        "prices_in_db": price_count,
        "scheduler":    get_scheduler_status(),
        "ai_models": {
            "sentiment": get_sentiment_status(),
            "anomaly":   get_anomaly_status(),
        },
    }


@app.get("/", tags=["Health"])
def root():
    return {
        "status":  "running",
        "project": "NEXUS",
        "version": "1.0.0",
        "docs":    "/docs",
    }


@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status":  "healthy",
        "service": "NEXUS API",
        "version": "1.0.0",
    }
