"""
Test all email and SMS templates.
Run: python scripts/test_all_templates.py
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from services.email_service import (
    generate_verification_code,
    send_verification_email,
    send_welcome_email,
    send_password_reset_email,
    send_upgrade_request_received,
    send_upgrade_approved,
    send_upgrade_rejected,
    send_anomaly_alert_email,
    send_admin_upgrade_notification,
    send_account_disabled_email,
    send_account_enabled_email,
)
from services.sms_service import (
    format_phone,
    send_verification_sms,
    send_password_reset_sms,
    send_anomaly_alert_sms,
    send_ai_signal_sms,
    send_upgrade_approved_sms,
    send_trade_executed_sms,
)


def test_email_templates():
    print("=" * 50)
    print("Testing Email Templates")
    print("=" * 50)

    test_email = input("Enter test email (or press Enter to skip): ").strip()
    if not test_email:
        print("Email tests skipped.")
        return

    code = generate_verification_code()
    name = "Test User"

    templates = [
        ("Verification Code",    lambda: send_verification_email(test_email, code, name)),
        ("Welcome Email",        lambda: send_welcome_email(test_email, name, "Trader")),
        ("Password Reset",       lambda: send_password_reset_email(test_email, code, name)),
        ("Upgrade Request Recv", lambda: send_upgrade_request_received(test_email, name, "Analyst (Free)", "Trader ($29/mo)")),
        ("Upgrade Approved",     lambda: send_upgrade_approved(test_email, name, "Trader ($29/mo)", "Welcome to the platform!")),
        ("Upgrade Rejected",     lambda: send_upgrade_rejected(test_email, name, "Trader ($29/mo)", "Please contact us for billing.")),
        ("Anomaly Alert",        lambda: send_anomaly_alert_email(test_email, name, "BTC", 0.89, "high", "Volume spike +847% vs 20D average")),
        ("Admin Notification",   lambda: send_admin_upgrade_notification(test_email, name, "test@nexus.app", "Analyst (Free)", "Trader ($29/mo)", 42)),
        ("Account Disabled",     lambda: send_account_disabled_email(test_email, name, "Suspicious activity detected.")),
        ("Account Enabled",      lambda: send_account_enabled_email(test_email, name)),
    ]

    for label, fn in templates:
        print(f"  Sending {label}... ", end="", flush=True)
        result = fn()
        print("OK" if result else "FAILED")


def test_sms_templates():
    print()
    print("=" * 50)
    print("Testing SMS Templates")
    print("=" * 50)

    phone = input("Enter test phone e.g. 03001234567 (or Enter to skip): ").strip()
    if not phone:
        print("SMS tests skipped.")
        return

    formatted = format_phone(phone)
    print(f"Formatted: {formatted}")

    code = generate_verification_code()

    templates = [
        ("Verification SMS",     lambda: send_verification_sms(phone, code)),
        ("Password Reset SMS",   lambda: send_password_reset_sms(phone, code)),
        ("Anomaly Alert SMS",    lambda: send_anomaly_alert_sms(phone, "BTC", 0.89, "high", "Volume spike detected")),
        ("AI Signal SMS",        lambda: send_ai_signal_sms(phone, "ETH", "BULLISH", "STRONG", 87)),
        ("Upgrade Approved SMS", lambda: send_upgrade_approved_sms(phone, "Test User", "Trader")),
        ("Trade Executed SMS",   lambda: send_trade_executed_sms(phone, "BUY", "BTC", 0.001, 68420.50)),
    ]

    for label, fn in templates:
        print(f"  Sending {label}... ", end="", flush=True)
        result = fn()
        print("OK" if result else "FAILED (check console above)")


if __name__ == "__main__":
    test_email_templates()
    test_sms_templates()
    print()
    print("Template test complete.")
