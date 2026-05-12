from sqlalchemy import Column, Integer, String, Boolean, Text, DateTime, Float
from datetime import datetime, timezone
from database import Base


class User(Base):
    __tablename__ = "users"

    id            = Column(Integer, primary_key=True, autoincrement=True)
    email         = Column(String(255), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    full_name     = Column(String(255), nullable=True)
    role          = Column(String(50), default="analyst", nullable=False)
    is_active     = Column(Boolean, default=True, nullable=False)

    # Contact & verification
    phone         = Column(String(20), nullable=True, unique=True, index=True)
    is_verified   = Column(Boolean, default=False)
    verify_method = Column(String(10), nullable=True)  # 'email' or 'sms'

    # OAuth
    google_id     = Column(String(100), nullable=True)

    # Profile
    avatar_url    = Column(Text,        nullable=True)
    bio           = Column(Text,        nullable=True)
    display_name  = Column(String(100), nullable=True)
    job_title     = Column(String(100), nullable=True)
    company       = Column(String(100), nullable=True)
    location      = Column(String(100), nullable=True)

    # Social links
    linkedin_url  = Column(String(200), nullable=True)
    twitter_url   = Column(String(200), nullable=True)
    github_url    = Column(String(200), nullable=True)
    website_url   = Column(String(200), nullable=True)

    # Preferences
    timezone      = Column(String(50),  default='UTC')
    currency      = Column(String(10),  default='USD')
    date_format   = Column(String(20),  nullable=True, default='MM/DD/YYYY')

    # 2FA / Security
    totp_secret          = Column(String(64),  nullable=True)
    two_fa_enabled       = Column(Boolean,     default=False, nullable=False)
    otp_code             = Column(String(10),  nullable=True)
    otp_expires_at       = Column(DateTime,    nullable=True)
    otp_type             = Column(String(20),  nullable=True)
    last_password_change = Column(DateTime,    nullable=True)

    # ── Notification Preferences ──────────────────────────────────
    # In-app channel
    notif_inapp_critical  = Column(Boolean, default=True,  nullable=False)
    notif_inapp_high      = Column(Boolean, default=True,  nullable=False)
    notif_inapp_sentiment = Column(Boolean, default=True,  nullable=False)
    notif_inapp_forecast  = Column(Boolean, default=True,  nullable=False)
    notif_inapp_portfolio = Column(Boolean, default=True,  nullable=False)
    notif_inapp_weekly    = Column(Boolean, default=True,  nullable=False)
    # Email channel
    notif_email_critical  = Column(Boolean, default=True,  nullable=False)
    notif_email_high      = Column(Boolean, default=True,  nullable=False)
    notif_email_sentiment = Column(Boolean, default=False, nullable=False)
    notif_email_forecast  = Column(Boolean, default=False, nullable=False)
    notif_email_portfolio = Column(Boolean, default=False, nullable=False)
    notif_email_weekly    = Column(Boolean, default=False, nullable=False)
    # SMS channel
    notif_sms_critical    = Column(Boolean, default=False, nullable=False)
    notif_sms_high        = Column(Boolean, default=False, nullable=False)
    notif_sms_sentiment   = Column(Boolean, default=False, nullable=False)
    notif_sms_forecast    = Column(Boolean, default=False, nullable=False)
    notif_sms_portfolio   = Column(Boolean, default=False, nullable=False)
    notif_sms_weekly      = Column(Boolean, default=False, nullable=False)
    # Quiet hours
    quiet_hours_enabled   = Column(Boolean, default=False, nullable=False)
    quiet_hours_start     = Column(String(5),  default='22:00', nullable=True)
    quiet_hours_end       = Column(String(5),  default='08:00', nullable=True)
    quiet_hours_timezone  = Column(String(50), default='UTC',   nullable=True)
    # Minimum severity thresholds
    min_severity_inapp    = Column(String(20), default='all',      nullable=True)
    min_severity_email    = Column(String(20), default='high',     nullable=True)
    min_severity_sms      = Column(String(20), default='critical', nullable=True)

    # ── Alert Configuration ───────────────────────────────────────
    anomaly_sensitivity = Column(Float,   default=7.0,  nullable=True)
    coin_alert_config   = Column(Text,    nullable=True)   # JSON: {"BTC": {"enabled": true, "min_score": 0.5, "severity": "medium"}}
    custom_signals      = Column(Text,    nullable=True)   # JSON: [{"indicator": "RSI", "operator": ">", "value": 70}]

    created_at    = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at    = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
