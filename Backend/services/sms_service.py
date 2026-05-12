"""
NEXUS SMS Service
All SMS templates for the platform.
Uses Twilio free trial — no credit card needed.

Setup:
  1. Sign up at twilio.com/try-twilio
  2. Get Account SID, Auth Token, and phone number
  3. Add to .env file
  4. Verify your phone at twilio.com/console/phone-numbers/verified
"""
from config import settings


def send_sms(to_phone: str, message: str) -> bool:
    """
    Send SMS via Twilio.
    to_phone must be E.164 format: +923001234567
    Returns True on success, False on failure.
    """
    if not settings.TWILIO_ACCOUNT_SID or not settings.TWILIO_AUTH_TOKEN:
        print(f"[SMS] Not configured. Would have sent to {to_phone}: {message[:50]}...")
        return False

    if not settings.TWILIO_PHONE_NUMBER:
        print("[SMS] TWILIO_PHONE_NUMBER not set in .env")
        return False

    try:
        from twilio.rest import Client
        client = Client(
            settings.TWILIO_ACCOUNT_SID,
            settings.TWILIO_AUTH_TOKEN
        )
        msg = client.messages.create(
            body  = message,
            from_ = settings.TWILIO_PHONE_NUMBER,
            to    = to_phone
        )
        print(f"[SMS] Sent to {to_phone}. SID: {msg.sid}")
        return True

    except Exception as e:
        error = str(e)
        if "21608" in error:
            print(f"[SMS] Trial error: {to_phone} not verified.")
            print("Add verified numbers at twilio.com/console/phone-numbers/verified")
        elif "20003" in error:
            print("[SMS] Twilio auth failed. Check SID and Auth Token in .env")
        elif "21211" in error:
            print(f"[SMS] Invalid phone number: {to_phone}")
            print("Must be E.164 format: +923001234567")
        else:
            print(f"[SMS] Error: {error}")
        return False


def format_phone(phone: str) -> str:
    """
    Convert Pakistani phone to E.164 format.
    03001234567   -> +923001234567
    3001234567    -> +923001234567
    +923001234567 -> +923001234567
    """
    phone = ''.join(c for c in phone if c.isdigit() or c == '+')
    if phone.startswith('0'):
        phone = '+92' + phone[1:]
    elif not phone.startswith('+') and len(phone) == 10:
        phone = '+92' + phone
    elif not phone.startswith('+'):
        phone = '+' + phone
    return phone


# ══════════════════════════════════════════════════
# SMS TEMPLATES
# ══════════════════════════════════════════════════

def send_verification_sms(to_phone: str, code: str) -> bool:
    """Signup verification code via SMS."""
    message = (
        f"NEXUS Verification Code: {code}\n"
        f"Valid for 10 minutes.\n"
        f"Do not share this code with anyone.\n"
        f"nexus.app"
    )
    return send_sms(format_phone(to_phone), message)


def send_password_reset_sms(to_phone: str, code: str) -> bool:
    """Password reset code via SMS."""
    message = (
        f"NEXUS Password Reset: {code}\n"
        f"Valid for 10 minutes.\n"
        f"If you did not request this, ignore this message."
    )
    return send_sms(format_phone(to_phone), message)


def send_anomaly_alert_sms(
    to_phone: str,
    coin: str,
    score: float,
    severity: str,
    description: str
) -> bool:
    """Anomaly detection alert via SMS."""
    severity_emoji = {
        "critical": "\U0001f534",
        "high":     "\U0001f7e0",
        "medium":   "\U0001f7e1",
        "low":      "\U0001f7e2",
    }.get(severity.lower(), "⚠")

    message = (
        f"{severity_emoji} NEXUS ALERT\n"
        f"Coin: {coin}\n"
        f"Severity: {severity.upper()}\n"
        f"Score: {score:.2f}/1.00\n"
        f"{description[:100]}\n"
        f"View: nexus.app/anomaly"
    )
    return send_sms(format_phone(to_phone), message)


def send_ai_signal_sms(
    to_phone: str,
    coin: str,
    direction: str,
    strength: str,
    score: int
) -> bool:
    """AI signal notification via SMS."""
    direction_emoji = "\U0001f4c8" if direction == "BULLISH" else "\U0001f4c9"

    message = (
        f"{direction_emoji} NEXUS SIGNAL\n"
        f"Coin: {coin}\n"
        f"Direction: {direction}\n"
        f"Strength: {strength}\n"
        f"Score: {score}/100\n"
        f"Trade: nexus.app/signals"
    )
    return send_sms(format_phone(to_phone), message)


def send_upgrade_approved_sms(
    to_phone: str,
    full_name: str,
    new_plan: str
) -> bool:
    """Plan upgrade approval notification via SMS."""
    message = (
        f"NEXUS: Hi {full_name.split()[0]}!\n"
        f"Your {new_plan} plan is now active.\n"
        f"All features are unlocked.\n"
        f"Sign in: nexus.app"
    )
    return send_sms(format_phone(to_phone), message)


def send_trade_executed_sms(
    to_phone: str,
    side: str,
    coin: str,
    quantity: float,
    price: float = None
) -> bool:
    """Trade execution confirmation via SMS."""
    price_str = f"at ${price:,.2f}" if price else "at market price"

    message = (
        f"NEXUS TRADE EXECUTED\n"
        f"{side} {quantity} {coin} {price_str}\n"
        f"On Binance Testnet.\n"
        f"View: nexus.app/trading"
    )
    return send_sms(format_phone(to_phone), message)
