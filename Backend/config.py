from functools import lru_cache
import os

from pydantic import field_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Existing settings
    DATABASE_URL: str = "sqlite:///./nexus.db"
    DEBUG: bool = True
    APP_NAME: str = "NEXUS API"
    APP_VERSION: str = "1.0.0"
    NEWS_API_KEY: str = ""

    # JWT Security
    SECRET_KEY: str = "nexus-default-secret-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Rate Limiting
    RATE_LIMIT_LOGIN: str = "5/minute"
    RATE_LIMIT_REGISTER: str = "3/minute"

    # Admin
    ADMIN_SECRET_PATH: str = "nexus-control-2026"

    # Email
    MAIL_USERNAME:    str = ""
    MAIL_PASSWORD:    str = ""
    MAIL_FROM:        str = ""
    MAIL_FROM_NAME:   str = "NEXUS Platform"
    MAIL_PORT:        int = 587
    MAIL_SERVER:      str = "smtp.gmail.com"

    # SMS Twilio
    TWILIO_ACCOUNT_SID:  str = ""
    TWILIO_AUTH_TOKEN:   str = ""
    TWILIO_PHONE_NUMBER: str = ""

    # Verification
    VERIFICATION_CODE_EXPIRE_MINUTES: int = 10
    MAX_VERIFICATION_ATTEMPTS:        int = 5

    # Google OAuth
    GOOGLE_CLIENT_ID:     str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI:  str = "http://localhost:8000/auth/google/callback"
    FRONTEND_URL:         str = "http://localhost:5173"

    # Stripe
    STRIPE_SECRET_KEY:      str = ""
    STRIPE_PUBLISHABLE_KEY: str = ""
    STRIPE_WEBHOOK_SECRET:  str = ""

    @field_validator("DEBUG", mode="before")
    @classmethod
    def parse_debug(cls, v):
        if isinstance(v, bool):
            return v
        if isinstance(v, str):
            value = v.strip().lower()
            if value in {"true", "1", "yes", "on", "debug", "development", "dev"}:
                return True
            if value in {"false", "0", "no", "off", "release", "production", "prod"}:
                return False
        return v

    class Config:
        env_file = ".env"
        extra = "allow"


@lru_cache()
def get_settings():
    return Settings()


settings = get_settings()
