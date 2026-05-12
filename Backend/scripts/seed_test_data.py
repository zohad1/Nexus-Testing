"""
NEXUS — Test Data Seed Script
Creates every user account and related DB record needed for the Selenium test suite.

Usage (from Backend/ directory):
    python scripts/seed_test_data.py
    python scripts/seed_test_data.py --wipe   # drop all test rows first
"""

import sys
import os
import argparse
from datetime import datetime, timezone, timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database import SessionLocal, engine
from security import hash_password

# ── models ───────────────────────────────────────────────────────────────────
from models.user             import User
from models.portfolio        import Portfolio
from models.holding          import Holding
from models.upgrade_request  import UpgradeRequest
from models.settings         import UserSettings
from models.alert            import AnomalyAlert
from models.audit            import AuditLog

# NotificationPreference table may have missing columns in the DB schema;
# we'll migrate them if needed before importing the ORM class.

# ── helpers ──────────────────────────────────────────────────────────────────
def now():
    return datetime.now(timezone.utc)

def days_ago(n):
    return datetime.now(timezone.utc) - timedelta(days=n)

def upsert_user(db, email, password, full_name, role,
                phone=None, is_active=True, is_verified=True, verify_method="email"):
    user = db.query(User).filter(User.email == email).first()
    if user:
        # Ensure fields are up to date
        user.role          = role
        user.is_active     = is_active
        user.is_verified   = is_verified
        user.full_name     = full_name
        user.password_hash = hash_password(password)
        if phone:
            user.phone = phone
        db.commit()
        db.refresh(user)
        print(f"  [updated] {email} | role={role}")
    else:
        user = User(
            email         = email,
            password_hash = hash_password(password),
            full_name     = full_name,
            role          = role,
            is_active     = is_active,
            is_verified   = is_verified,
            verify_method = verify_method,
            phone         = phone,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        print(f"  [created] {email} | role={role}")
    return user


def ensure_notification_columns(engine):
    """Add missing columns to notification_preferences if they don't exist."""
    with engine.connect() as conn:
        from sqlalchemy import text, inspect
        insp = inspect(engine)
        if "notification_preferences" not in insp.get_table_names():
            return
        cols = [c["name"] for c in insp.get_columns("notification_preferences")]
        additions = [
            ("quiet_hours_start", "VARCHAR(5) DEFAULT NULL"),
            ("quiet_hours_end",   "VARCHAR(5) DEFAULT NULL"),
            ("updated_at",        "DATETIME DEFAULT NULL"),
        ]
        for col, col_def in additions:
            if col not in cols:
                conn.execute(text(
                    f"ALTER TABLE notification_preferences ADD COLUMN {col} {col_def}"
                ))
                conn.commit()
                print(f"  [migrated] Added column notification_preferences.{col}")


def seed_notification_prefs(db, user_id):
    """Insert default notification preference rows for a user (raw SQL to avoid ORM schema issues)."""
    from sqlalchemy import text
    existing = db.execute(
        text("SELECT COUNT(*) FROM notification_preferences WHERE user_id = :uid"),
        {"uid": user_id}
    ).scalar()
    if existing:
        return
    prefs = [
        ("email", "anomaly",       True,  "medium"),
        ("email", "price_alert",   True,  "low"),
        ("email", "upgrade",       True,  "low"),
        ("sms",   "anomaly",       False, "high"),
        ("sms",   "price_alert",   False, "high"),
    ]
    for channel, alert_type, enabled, min_sev in prefs:
        db.execute(text("""
            INSERT INTO notification_preferences
              (user_id, channel, alert_type, enabled, min_severity, created_at, updated_at)
            VALUES (:uid, :ch, :at, :en, :ms, :now, :now)
        """), {
            "uid": user_id, "ch": channel, "at": alert_type,
            "en":  1 if enabled else 0, "ms": min_sev,
            "now": datetime.utcnow().isoformat(),
        })
    db.commit()


def seed_settings(db, user_id, theme="light"):
    existing = db.query(UserSettings).filter(UserSettings.user_id == user_id).first()
    if not existing:
        db.add(UserSettings(user_id=user_id, theme=theme))
        db.commit()


def seed_portfolio(db, user_id, name, holdings: list[dict]) -> Portfolio:
    port = db.query(Portfolio).filter(Portfolio.user_id == user_id).first()
    if not port:
        port = Portfolio(user_id=user_id, name=name, total_value=0.0)
        db.add(port)
        db.commit()
        db.refresh(port)

    existing_symbols = {
        h.symbol for h in db.query(Holding).filter(Holding.portfolio_id == port.id).all()
    }
    total = 0.0
    for h in holdings:
        if h["symbol"] not in existing_symbols:
            holding = Holding(
                portfolio_id  = port.id,
                symbol        = h["symbol"],
                coin_id       = h["coin_id"],
                quantity      = h["qty"],
                entry_price   = h["price"],
                current_value = h["qty"] * h["price"],
            )
            db.add(holding)
            total += h["qty"] * h["price"]
    port.total_value = total or port.total_value
    db.commit()
    return port


def seed_upgrade_request(db, user, requested_role, status,
                         admin_note=None, reviewed_by=None):
    existing = db.query(UpgradeRequest).filter(
        UpgradeRequest.user_id        == user.id,
        UpgradeRequest.requested_role == requested_role,
        UpgradeRequest.status         == status,
    ).first()
    if existing:
        return existing
    req = UpgradeRequest(
        user_id        = user.id,
        user_email     = user.email,
        user_name      = user.full_name,
        current_role   = user.role,
        requested_role = requested_role,
        status         = status,
        admin_note     = admin_note,
        reviewed_by    = reviewed_by,
        reviewed_at    = now() if status != "pending" else None,
        created_at     = days_ago(2),
    )
    db.add(req)
    db.commit()
    db.refresh(req)
    return req


def seed_anomaly_alerts(db):
    if db.query(AnomalyAlert).count() >= 5:
        return
    alerts = [
        ("Bitcoin",  "BTC", 0.91, "high",
         "Unusual volume spike: 3.2x 24h average. Price up 8% in 1 hour.",
         67500.0),
        ("Ethereum", "ETH", 0.76, "high",
         "Whale wallet moved 42,000 ETH to exchange. Sell pressure expected.",
         3420.0),
        ("Solana",   "SOL", 0.58, "medium",
         "Network congestion detected. TPS dropped 40% below baseline.",
         172.0),
        ("BNB",      "BNB", 0.42, "medium",
         "Large options expiry approaching. OI increased 60% in 6h.",
         610.0),
        ("Cardano",  "ADA", 0.28, "low",
         "Social sentiment divergence: bearish posts +120% vs neutral price action.",
         0.51),
        ("Ripple",   "XRP", 0.33, "low",
         "Dormant whale wallet active after 8 months. Watching for movement.",
         0.62),
        ("Dogecoin", "DOGE", 0.67, "medium",
         "Celebrity mention spike on Twitter. Volume 5x normal.",
         0.18),
    ]
    for coin, symbol, score, severity, desc, price in alerts:
        db.add(AnomalyAlert(
            coin               = coin,
            symbol             = symbol,
            score              = score,
            severity           = severity,
            description        = desc,
            price_at_detection = price,
            acknowledged       = 0,
            created_at         = days_ago(1),
        ))
    # One acknowledged alert
    db.add(AnomalyAlert(
        coin               = "Polkadot",
        symbol             = "DOT",
        score              = 0.55,
        severity           = "medium",
        description        = "Cross-chain bridge anomaly detected. Resolved.",
        price_at_detection = 8.20,
        acknowledged       = 1,
        acknowledged_at    = now(),
        created_at         = days_ago(3),
    ))
    db.commit()
    print("  [created] Anomaly alerts seeded (7 active + 1 acknowledged)")


def seed_audit_logs(db, users: dict):
    if db.query(AuditLog).count() >= 10:
        return
    admin = users.get("admin")
    demo  = users.get("demo")
    trader = users.get("trader")
    logs = [
        (admin,  "admin_login",       "Admin logged in from 127.0.0.1",          "127.0.0.1", "success"),
        (demo,   "user_login",        "User logged in",                           "127.0.0.1", "success"),
        (demo,   "upgrade_requested", "User requested upgrade to trader",         "127.0.0.1", "success"),
        (admin,  "upgrade_approved",  "Admin approved upgrade for demo@nexus.app","127.0.0.1", "success"),
        (trader, "user_login",        "Trader user logged in",                    "127.0.0.1", "success"),
        (trader, "portfolio_view",    "Viewed portfolio dashboard",               "127.0.0.1", "success"),
        (None,   "failed_login",      "Failed login attempt: unknown@test.com",   "10.0.0.1",  "failure"),
        (demo,   "settings_updated",  "User updated notification preferences",    "127.0.0.1", "success"),
    ]
    for user, action, details, ip, status in logs:
        db.add(AuditLog(
            user_id    = user.id    if user else None,
            user_email = user.email if user else "unknown@test.com",
            action     = action,
            details    = details,
            ip_address = ip,
            user_agent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Selenium/4.x",
            status     = status,
            created_at = days_ago(1),
        ))
    db.commit()
    print("  [created] Audit log entries seeded")


# ── main ─────────────────────────────────────────────────────────────────────
def run(wipe=False):
    db = SessionLocal()

    # Migrate missing columns before anything else
    print("\n[0] Schema migrations")
    ensure_notification_columns(engine)

    # ── Optional wipe of test rows ────────────────────────────────────────
    TEST_EMAILS = {
        "demo@nexus.app",
        "trader@nexus.app",
        "trader2@nexus.app",
        "analyst2@nexus.app",
        "inactive@nexus.app",
        "unverified@nexus.app",
        "ratelimit@nexus.app",
        "portfolio_trader@nexus.app",
    }
    if wipe:
        print("\n[wipe] Removing existing test rows...")
        for email in TEST_EMAILS:
            u = db.query(User).filter(User.email == email).first()
            if u:
                db.query(UpgradeRequest).filter(UpgradeRequest.user_id == u.id).delete()
                db.query(UserSettings).filter(UserSettings.user_id == u.id).delete()
                port = db.query(Portfolio).filter(Portfolio.user_id == u.id).first()
                if port:
                    db.query(Holding).filter(Holding.portfolio_id == port.id).delete()
                    db.delete(port)
                db.delete(u)
        db.query(AnomalyAlert).delete()
        db.query(AuditLog).delete()
        db.commit()
        print("  Done.")

    users = {}

    # ────────────────────────────────────────────────────────────────────────
    # 1. ADMIN USERS
    # ────────────────────────────────────────────────────────────────────────
    print("\n[1] Admin users")

    users["admin"] = upsert_user(
        db, "admin@nexus.app", "Admin@2026Nexus",
        "NEXUS Administrator", "admin",
    )
    users["uhad_admin"] = upsert_user(
        db, "uhad@nexus.app", "Nexus@2026",
        "Uhad Admin", "admin",
    )

    # ────────────────────────────────────────────────────────────────────────
    # 2. DEMO / PRIMARY TEST USERS
    # ────────────────────────────────────────────────────────────────────────
    print("\n[2] Primary test accounts")

    # demo analyst — used by Selenium as the logged-in analyst
    users["demo"] = upsert_user(
        db, "demo@nexus.app", "Demo@2026",
        "Demo Analyst", "analyst",
    )

    # trader — used for feature-unlocked page tests
    users["trader"] = upsert_user(
        db, "trader@nexus.app", "Trader@2026",
        "Demo Trader", "trader",
    )

    # second analyst — for upgrade flow tests
    users["analyst2"] = upsert_user(
        db, "analyst2@nexus.app", "Analyst@2026",
        "Second Analyst", "analyst",
    )

    # second trader — for approved-upgrade display in admin
    users["trader2"] = upsert_user(
        db, "trader2@nexus.app", "Trader2@2026",
        "Second Trader", "trader",
    )

    # portfolio_trader — trader with rich portfolio for portfolio page tests
    users["portfolio_trader"] = upsert_user(
        db, "portfolio_trader@nexus.app", "Portfolio@2026",
        "Portfolio Trader", "trader",
    )

    # ────────────────────────────────────────────────────────────────────────
    # 3. EDGE CASE USERS
    # ────────────────────────────────────────────────────────────────────────
    print("\n[3] Edge-case accounts")

    # inactive — tests that disabled accounts are rejected at login
    users["inactive"] = upsert_user(
        db, "inactive@nexus.app", "Inactive@2026",
        "Inactive User", "analyst",
        is_active=False, is_verified=True,
    )

    # unverified — tests that unverified accounts are rejected at login
    users["unverified"] = upsert_user(
        db, "unverified@nexus.app", "Unverified@2026",
        "Unverified User", "analyst",
        is_active=True, is_verified=False,
    )

    # rate-limit test account (wrong-password hammering target)
    users["ratelimit"] = upsert_user(
        db, "ratelimit@nexus.app", "RateLimit@2026",
        "Rate Limit Test", "analyst",
    )

    # fix testuser which was left unverified from earlier sessions
    upsert_user(
        db, "testuser@nexus.app", "Test@2026",
        "Test User", "analyst",
        is_active=True, is_verified=True,
    )

    # ────────────────────────────────────────────────────────────────────────
    # 4. USER SETTINGS (every active user gets a settings row)
    # ────────────────────────────────────────────────────────────────────────
    print("\n[4] User settings")
    settings_map = {
        "demo":             "light",
        "trader":           "dark",
        "analyst2":         "light",
        "trader2":          "dark",
        "portfolio_trader": "dark",
        "admin":            "light",
        "uhad_admin":       "light",
    }
    for key, theme in settings_map.items():
        if key in users:
            seed_settings(db, users[key].id, theme)
            print(f"  [settings] {users[key].email} theme={theme}")

    # ────────────────────────────────────────────────────────────────────────
    # 5. NOTIFICATION PREFERENCES
    # ────────────────────────────────────────────────────────────────────────
    print("\n[5] Notification preferences")
    for key in ["demo", "trader", "analyst2", "portfolio_trader"]:
        if key in users:
            seed_notification_prefs(db, users[key].id)
            print(f"  [notif prefs] {users[key].email}")

    # ────────────────────────────────────────────────────────────────────────
    # 6. PORTFOLIOS & HOLDINGS
    # ────────────────────────────────────────────────────────────────────────
    print("\n[6] Portfolios & holdings")

    # demo analyst — small portfolio (basic features visible)
    seed_portfolio(db, users["demo"].id, "NEXUS Demo Portfolio", [
        {"symbol": "BTC",  "coin_id": "bitcoin",   "qty": 0.85,    "price": 67500.0},
        {"symbol": "ETH",  "coin_id": "ethereum",  "qty": 8.5,     "price": 3420.0},
        {"symbol": "SOL",  "coin_id": "solana",    "qty": 120.0,   "price": 172.0},
        {"symbol": "BNB",  "coin_id": "binancecoin","qty": 20.0,   "price": 610.0},
        {"symbol": "ADA",  "coin_id": "cardano",   "qty": 5000.0,  "price": 0.51},
    ])
    print(f"  [portfolio] demo@nexus.app — 5 holdings")

    # trader — larger portfolio with more assets
    seed_portfolio(db, users["trader"].id, "Trader Portfolio", [
        {"symbol": "BTC",  "coin_id": "bitcoin",   "qty": 2.5,     "price": 67500.0},
        {"symbol": "ETH",  "coin_id": "ethereum",  "qty": 25.0,    "price": 3420.0},
        {"symbol": "SOL",  "coin_id": "solana",    "qty": 500.0,   "price": 172.0},
        {"symbol": "BNB",  "coin_id": "binancecoin","qty": 80.0,   "price": 610.0},
        {"symbol": "AVAX", "coin_id": "avalanche-2","qty": 200.0,  "price": 37.5},
        {"symbol": "DOT",  "coin_id": "polkadot",  "qty": 800.0,   "price": 8.2},
        {"symbol": "LINK", "coin_id": "chainlink", "qty": 300.0,   "price": 15.4},
    ])
    print(f"  [portfolio] trader@nexus.app — 7 holdings")

    # portfolio_trader — diversified high-value portfolio for portfolio page tests
    seed_portfolio(db, users["portfolio_trader"].id, "Alpha Portfolio", [
        {"symbol": "BTC",  "coin_id": "bitcoin",    "qty": 5.0,    "price": 67500.0},
        {"symbol": "ETH",  "coin_id": "ethereum",   "qty": 50.0,   "price": 3420.0},
        {"symbol": "SOL",  "coin_id": "solana",     "qty": 1000.0, "price": 172.0},
        {"symbol": "BNB",  "coin_id": "binancecoin","qty": 150.0,  "price": 610.0},
        {"symbol": "AVAX", "coin_id": "avalanche-2","qty": 400.0,  "price": 37.5},
        {"symbol": "MATIC","coin_id": "matic-network","qty":5000.0,"price": 0.85},
        {"symbol": "LINK", "coin_id": "chainlink",  "qty": 600.0,  "price": 15.4},
        {"symbol": "UNI",  "coin_id": "uniswap",    "qty": 1200.0, "price": 9.8},
        {"symbol": "ATOM", "coin_id": "cosmos",     "qty": 900.0,  "price": 8.6},
        {"symbol": "XRP",  "coin_id": "ripple",     "qty": 20000.0,"price": 0.62},
    ])
    print(f"  [portfolio] portfolio_trader@nexus.app — 10 holdings")

    # ────────────────────────────────────────────────────────────────────────
    # 7. UPGRADE REQUESTS — cover all 3 statuses for admin panel tests
    # ────────────────────────────────────────────────────────────────────────
    print("\n[7] Upgrade requests")
    admin_id = users["admin"].id

    # pending — demo analyst wanting to upgrade
    seed_upgrade_request(
        db, users["demo"], "trader", "pending",
    )
    print("  [upgrade] demo@nexus.app -> trader | pending")

    # pending — analyst2 wanting to upgrade
    seed_upgrade_request(
        db, users["analyst2"], "trader", "pending",
    )
    print("  [upgrade] analyst2@nexus.app -> trader | pending")

    # approved — trader2 was previously upgraded
    seed_upgrade_request(
        db, users["trader2"], "trader", "approved",
        admin_note="Welcome to Trader plan! Your account has been upgraded.",
        reviewed_by=admin_id,
    )
    print("  [upgrade] trader2@nexus.app -> trader | approved")

    # rejected — some request that was turned down
    seed_upgrade_request(
        db, users["ratelimit"], "trader", "rejected",
        admin_note="Please contact billing to complete your subscription.",
        reviewed_by=admin_id,
    )
    print("  [upgrade] ratelimit@nexus.app -> trader | rejected")

    # ────────────────────────────────────────────────────────────────────────
    # 8. ANOMALY ALERTS
    # ────────────────────────────────────────────────────────────────────────
    print("\n[8] Anomaly alerts")
    seed_anomaly_alerts(db)

    # ────────────────────────────────────────────────────────────────────────
    # 9. AUDIT LOGS
    # ────────────────────────────────────────────────────────────────────────
    print("\n[9] Audit logs")
    seed_audit_logs(db, users)

    # ────────────────────────────────────────────────────────────────────────
    # SUMMARY
    # ────────────────────────────────────────────────────────────────────────
    db.close()
    print("\n" + "=" * 60)
    print("NEXUS Test Data Seed — Complete")
    print("=" * 60)
    print()
    print("  ACCOUNT ROSTER")
    print("  " + "-" * 53 + "")
    accounts = [
        ("admin@nexus.app",            "Admin@2026Nexus",  "admin",   "Primary admin"),
        ("uhad@nexus.app",             "Nexus@2026",       "admin",   "Dev admin"),
        ("demo@nexus.app",             "Demo@2026",        "analyst", "Selenium analyst user"),
        ("trader@nexus.app",           "Trader@2026",      "trader",  "Trader feature tests"),
        ("analyst2@nexus.app",         "Analyst@2026",     "analyst", "Upgrade request tests"),
        ("trader2@nexus.app",          "Trader2@2026",     "trader",  "Approved upgrade display"),
        ("portfolio_trader@nexus.app", "Portfolio@2026",   "trader",  "Portfolio page tests"),
        ("inactive@nexus.app",         "Inactive@2026",    "analyst", "Disabled account test"),
        ("unverified@nexus.app",       "Unverified@2026",  "analyst", "Unverified account test"),
        ("ratelimit@nexus.app",        "RateLimit@2026",   "analyst", "Rate-limit hammering"),
        ("testuser@nexus.app",         "Test@2026",        "analyst", "Existing user (fixed)"),
    ]
    for email, pw, role, note in accounts:
        print(f"  {email:<35} {pw:<20} {role:<10} {note}")
    print()
    print("  UPGRADE REQUESTS")
    print("  " + "-" * 53)
    print("  demo@nexus.app      -> trader  | pending")
    print("  analyst2@nexus.app  -> trader  | pending")
    print("  trader2@nexus.app   -> trader  | approved")
    print("  ratelimit@nexus.app -> trader  | rejected")
    print()
    print("  OTHER DATA")
    print("  " + "-" * 53 + "")
    print("  Portfolios:     demo (5 holdings), trader (7), portfolio_trader (10)")
    print("  Anomaly alerts: 7 active + 1 acknowledged")
    print("  Audit logs:     8 entries")
    print("  User settings:  7 rows")
    print("  Notif prefs:    5 rows per user x 4 users")
    print()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed NEXUS test data")
    parser.add_argument("--wipe", action="store_true",
                        help="Delete existing test rows before seeding")
    args = parser.parse_args()
    run(wipe=args.wipe)
