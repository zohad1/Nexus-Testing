"""
NEXUS Security Check Script
Verifies the security configuration before going live.

Usage:
    cd Backend
    python scripts/security_check.py
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def check_secret_key():
    from config import settings
    key = settings.SECRET_KEY

    if key == "nexus-default-secret-change-in-production":
        print("  WARN  SECRET_KEY is still the default. Change it in .env!")
        print("        Generate one: python -c \"import secrets; print(secrets.token_hex(32))\"")
        return False

    if len(key) < 32:
        print(f"  WARN  SECRET_KEY is too short ({len(key)} chars). Use 32+ characters.")
        return False

    print(f"  OK    SECRET_KEY is set ({len(key)} chars)")
    return True


def check_debug_mode():
    from config import settings
    if settings.DEBUG:
        print("  WARN  DEBUG=True. Set DEBUG=False before production deployment.")
        return False
    print("  OK    DEBUG=False")
    return True


def check_email_config():
    from config import settings
    if not settings.MAIL_USERNAME or not settings.MAIL_PASSWORD:
        print("  WARN  Email not configured. MAIL_USERNAME or MAIL_PASSWORD missing.")
        return False
    print(f"  OK    Email configured: {settings.MAIL_USERNAME}")
    return True


def check_twilio_config():
    from config import settings
    if not settings.TWILIO_ACCOUNT_SID or not settings.TWILIO_AUTH_TOKEN:
        print("  INFO  Twilio not configured. SMS verification disabled.")
        return True
    print(f"  OK    Twilio configured: {settings.TWILIO_ACCOUNT_SID[:8]}...")
    return True


def check_database():
    from database import engine
    from sqlalchemy import inspect, text
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        inspector = inspect(engine)
        tables = inspector.get_table_names()
        print(f"  OK    Database connected. {len(tables)} tables found.")
        return True
    except Exception as e:
        print(f"  FAIL  Database error: {e}")
        return False


def check_cors():
    from config import settings
    print("  INFO  CORS origins configured for development.")
    print("        Update CORS origins in main.py before production.")
    return True


def check_rate_limiting():
    try:
        from slowapi import Limiter
        print("  OK    Rate limiting (slowapi) available")
        return True
    except ImportError:
        print("  FAIL  slowapi not installed. Run: pip install slowapi")
        return False


def check_password_hashing():
    try:
        from security import hash_password, verify_password
        pwd  = hash_password("TestPassword123")
        ok   = verify_password("TestPassword123", pwd)
        fail = verify_password("WrongPassword", pwd)

        if ok and not fail:
            print("  OK    bcrypt password hashing working")
            return True
        else:
            print("  FAIL  Password hashing not working correctly")
            return False
    except Exception as e:
        print(f"  FAIL  Password hashing error: {e}")
        return False


def check_jwt():
    try:
        from security import create_access_token, decode_token
        token = create_access_token({"user_id": 1, "role": "analyst"})
        data  = decode_token(token)

        if data["user_id"] == 1 and data["role"] == "analyst":
            print("  OK    JWT token create/decode working")
            return True
        else:
            print("  FAIL  JWT data mismatch")
            return False
    except Exception as e:
        print(f"  FAIL  JWT error: {e}")
        return False


def check_env_file():
    env_path = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        ".env"
    )
    if os.path.exists(env_path):
        print("  OK    .env file found")
        return True
    else:
        print("  WARN  .env file not found. Copy .env.example to .env and configure.")
        return False


def check_gitignore():
    gitignore_path = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        ".gitignore"
    )
    if not os.path.exists(gitignore_path):
        print("  WARN  .gitignore not found")
        return False

    with open(gitignore_path) as f:
        content = f.read()

    if ".env" in content:
        print("  OK    .gitignore includes .env")
        return True
    else:
        print("  WARN  .gitignore does not include .env — credentials may be committed!")
        return False


if __name__ == "__main__":
    print("=" * 50)
    print("NEXUS Security Check")
    print("=" * 50)

    checks = [
        ("Secret Key",       check_secret_key),
        ("Debug Mode",       check_debug_mode),
        ("Email Config",     check_email_config),
        ("SMS Config",       check_twilio_config),
        ("Database",         check_database),
        ("CORS",             check_cors),
        ("Rate Limiting",    check_rate_limiting),
        ("Password Hashing", check_password_hashing),
        ("JWT Tokens",       check_jwt),
        ("Env File",         check_env_file),
        ("Gitignore",        check_gitignore),
    ]

    results = []
    for name, fn in checks:
        print(f"\n{name}:")
        try:
            result = fn()
            results.append((name, result))
        except Exception as e:
            print(f"  ERROR {e}")
            results.append((name, False))

    print("\n" + "=" * 50)
    print("SECURITY SUMMARY")
    print("=" * 50)

    passed = sum(1 for _, r in results if r)
    total  = len(results)

    for name, result in results:
        status = "PASS" if result else "WARN"
        print(f"  [{status}] {name}")

    print(f"\n  {passed}/{total} checks passed")

    if passed == total:
        print("  All security checks passed!")
    else:
        print("  Review warnings before production deployment.")
