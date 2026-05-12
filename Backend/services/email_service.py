"""
NEXUS Email Service
Professional HTML email templates for all platform events.
Uses Gmail SMTP — no external email service needed.
"""
import smtplib
import random
import string
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from config import settings


def generate_verification_code(length: int = 6) -> str:
    return ''.join(random.choices(string.digits, k=length))


def send_email(to_email: str, subject: str, html_body: str, text_body: str) -> bool:
    if not settings.MAIL_USERNAME or not settings.MAIL_PASSWORD:
        print(f"[Email] Not configured. Would have sent to {to_email}: {subject}")
        return False
    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"]    = f"{settings.MAIL_FROM_NAME} <{settings.MAIL_FROM}>"
        msg["To"]      = to_email
        msg.attach(MIMEText(text_body, "plain"))
        msg.attach(MIMEText(html_body, "html"))
        with smtplib.SMTP(settings.MAIL_SERVER, settings.MAIL_PORT) as server:
            server.ehlo()
            server.starttls()
            server.login(settings.MAIL_USERNAME, settings.MAIL_PASSWORD)
            server.sendmail(settings.MAIL_FROM, to_email, msg.as_string())
        print(f"[Email] Sent to {to_email}: {subject}")
        return True
    except smtplib.SMTPAuthenticationError:
        print("[Email] Gmail auth failed. Check App Password in .env")
        return False
    except Exception as e:
        print(f"[Email] Error sending to {to_email}: {e}")
        return False


# ── Base HTML wrapper used by all templates ────────────────────
def _base_template(content: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>NEXUS</title>
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{ background-color: #F8F9FA; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }}
    .wrapper {{ background-color: #F8F9FA; padding: 40px 20px; }}
    .container {{ max-width: 560px; margin: 0 auto; }}
    .header {{ background: #0A0A0A; border-radius: 12px 12px 0 0; padding: 28px 36px; }}
    .logo {{ color: #FFFFFF; font-size: 20px; font-weight: 800; letter-spacing: -0.5px; }}
    .logo span {{ color: rgba(255,255,255,0.35); font-size: 10px; font-weight: 400; margin-left: 8px; vertical-align: middle; letter-spacing: 0.1em; text-transform: uppercase; }}
    .body {{ background: #FFFFFF; padding: 40px 36px; border-left: 1px solid rgba(0,0,0,0.08); border-right: 1px solid rgba(0,0,0,0.08); }}
    .footer {{ background: #F8F9FA; border-radius: 0 0 12px 12px; padding: 24px 36px; border: 1px solid rgba(0,0,0,0.06); border-top: none; }}
    h1 {{ font-size: 22px; font-weight: 700; color: #0A0A0A; margin-bottom: 8px; line-height: 1.3; }}
    p {{ font-size: 14px; color: #4B5563; line-height: 1.7; margin-bottom: 16px; }}
    .code-box {{ background: #0A0A0A; border-radius: 10px; padding: 24px; text-align: center; margin: 24px 0; }}
    .code {{ color: #FFFFFF; font-size: 40px; font-weight: 800; letter-spacing: 14px; font-family: 'Courier New', monospace; }}
    .code-expires {{ color: rgba(255,255,255,0.4); font-size: 11px; margin-top: 8px; letter-spacing: 0.05em; }}
    .btn {{ display: inline-block; background: #0A0A0A; color: #FFFFFF; padding: 13px 28px; border-radius: 8px; text-decoration: none; font-weight: 700; font-size: 14px; margin: 8px 0; }}
    .btn-outline {{ display: inline-block; background: transparent; color: #0A0A0A; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px; border: 1px solid rgba(0,0,0,0.15); margin: 8px 0; }}
    .divider {{ height: 1px; background: rgba(0,0,0,0.06); margin: 24px 0; }}
    .feature-row {{ display: flex; align-items: flex-start; margin-bottom: 12px; }}
    .check {{ background: #0A0A0A; color: #FFFFFF; width: 18px; height: 18px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; flex-shrink: 0; margin-right: 10px; margin-top: 2px; }}
    .feature-text {{ font-size: 13px; color: #4B5563; }}
    .alert-box {{ border-radius: 8px; padding: 16px 20px; margin: 20px 0; }}
    .alert-warning {{ background: rgba(245,158,11,0.08); border: 1px solid rgba(245,158,11,0.2); }}
    .alert-success {{ background: rgba(22,163,74,0.08); border: 1px solid rgba(22,163,74,0.2); }}
    .alert-danger  {{ background: rgba(220,38,38,0.08); border: 1px solid rgba(220,38,38,0.2); }}
    .alert-title {{ font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 4px; }}
    .alert-warning .alert-title {{ color: #D97706; }}
    .alert-success .alert-title {{ color: #16A34A; }}
    .alert-danger  .alert-title  {{ color: #DC2626; }}
    .alert-body {{ font-size: 13px; color: #4B5563; line-height: 1.6; }}
    .stat-row {{ display: flex; gap: 0; margin: 20px 0; border: 1px solid rgba(0,0,0,0.08); border-radius: 8px; overflow: hidden; }}
    .stat {{ flex: 1; padding: 16px; text-align: center; border-right: 1px solid rgba(0,0,0,0.08); }}
    .stat:last-child {{ border-right: none; }}
    .stat-value {{ font-size: 20px; font-weight: 800; color: #0A0A0A; font-family: 'Courier New', monospace; }}
    .stat-label {{ font-size: 10px; color: #9CA3AF; text-transform: uppercase; letter-spacing: 0.08em; margin-top: 2px; }}
    .footer-text {{ font-size: 11px; color: #9CA3AF; line-height: 1.6; }}
    .footer-logo {{ font-size: 13px; font-weight: 700; color: #4B5563; margin-bottom: 8px; }}
    .badge {{ display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 10px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }}
    .badge-black {{ background: #0A0A0A; color: #FFFFFF; }}
    .badge-green {{ background: rgba(22,163,74,0.1); color: #16A34A; border: 1px solid rgba(22,163,74,0.2); }}
    .badge-red   {{ background: rgba(220,38,38,0.1); color: #DC2626; border: 1px solid rgba(220,38,38,0.2); }}
    .badge-amber {{ background: rgba(245,158,11,0.1); color: #D97706; border: 1px solid rgba(245,158,11,0.2); }}
    .mono {{ font-family: 'Courier New', monospace; }}
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        <div class="logo">NEXUS <span>AI Intelligence Platform</span></div>
      </div>
      <div class="body">
        {content}
      </div>
      <div class="footer">
        <div class="footer-logo">NEXUS</div>
        <p class="footer-text">
          This email was sent by NEXUS AI Intelligence Platform.<br>
          If you did not request this email you can safely ignore it.<br>
          &copy; 2026 NEXUS Intelligence. All rights reserved.
        </p>
      </div>
    </div>
  </div>
</body>
</html>"""


# ══════════════════════════════════════════════════════════════
# PROFESSIONAL NEXUS EMAIL — structured info-rows layout
# ══════════════════════════════════════════════════════════════
def send_nexus_email(
    to_email:    str,
    subject:     str,
    title:       str,
    subtitle:    str        = "",
    info_rows:   list       = None,
    badge_text:  str        = None,
    badge_color: str        = "badge-black",
    body_text:   str        = "",
    action_url:  str        = None,
    action_label: str       = "View in NEXUS",
    alert_box:   dict       = None,
) -> bool:
    """
    Professional structured email with black header, optional badge, info-row table,
    body text, and CTA button.

    info_rows: list of (label, value) tuples rendered as a clean 2-col table.
    alert_box: dict with keys 'type' ('success'|'warning'|'danger'), 'title', 'body'.
    """
    from datetime import datetime

    badge_html = ""
    if badge_text:
        badge_html = f'<span class="badge {badge_color}" style="margin-bottom:12px;display:inline-block;">{badge_text}</span><br>'

    subtitle_html = f'<p style="font-size:13px;color:#9CA3AF;margin:4px 0 0;">{subtitle}</p>' if subtitle else ""

    rows_html = ""
    if info_rows:
        rows_html = '<table style="width:100%;border-collapse:collapse;margin:20px 0;">'
        for i, (label, value) in enumerate(info_rows):
            bg = "#FAFAFA" if i % 2 == 0 else "#FFFFFF"
            rows_html += f"""
            <tr style="background:{bg};">
              <td style="padding:10px 14px;font-size:12px;font-weight:600;color:#9CA3AF;
                         text-transform:uppercase;letter-spacing:0.06em;border:1px solid rgba(0,0,0,0.06);
                         white-space:nowrap;width:35%;">{label}</td>
              <td style="padding:10px 14px;font-size:13px;color:#0A0A0A;font-family:'Courier New',monospace;
                         border:1px solid rgba(0,0,0,0.06);">{value}</td>
            </tr>"""
        rows_html += "</table>"

    body_html = f'<p style="font-size:14px;color:#4B5563;line-height:1.7;margin:16px 0;">{body_text}</p>' if body_text else ""

    alert_html = ""
    if alert_box:
        atype  = alert_box.get("type", "warning")
        atitle = alert_box.get("title", "")
        abody  = alert_box.get("body",  "")
        alert_html = f"""
        <div class="alert-box alert-{atype}">
          <div class="alert-title">{atitle}</div>
          <div class="alert-body">{abody}</div>
        </div>"""

    action_html = ""
    if action_url:
        action_html = f"""
        <div style="text-align:center;margin:28px 0;">
          <a href="{action_url}" class="btn">{action_label} &rarr;</a>
        </div>"""

    timestamp = datetime.utcnow().strftime("%B %d, %Y &middot; %H:%M UTC")

    content = f"""
        {badge_html}
        <h1>{title}</h1>
        {subtitle_html}
        <div style="display:inline-block;background:rgba(0,0,0,0.04);border:1px solid rgba(0,0,0,0.08);
                    border-radius:4px;padding:4px 10px;font-size:11px;color:#9CA3AF;
                    letter-spacing:0.05em;margin:8px 0 16px;">{timestamp}</div>
        {rows_html}
        {body_html}
        {alert_html}
        {action_html}
    """

    text = f"{title}\n\n{subtitle}\n\n"
    if info_rows:
        for label, value in info_rows:
            text += f"{label}: {value}\n"
    if body_text:
        text += f"\n{body_text}\n"
    if action_url:
        text += f"\n{action_label}: {action_url}\n"
    text += "\nNEXUS Intelligence Platform"

    return send_email(to_email, subject, _base_template(content), text)


# ══════════════════════════════════════════════════════════════
# 1. SIGNUP VERIFICATION CODE
# ══════════════════════════════════════════════════════════════
def send_verification_email(to_email: str, code: str, full_name: str) -> bool:
    subject = f"Your NEXUS verification code: {code}"

    content = f"""
        <h1>Verify your account</h1>
        <p>Hi {full_name.split()[0]},</p>
        <p>Use the code below to complete your NEXUS account registration.
           This code expires in <strong>10 minutes</strong>.</p>

        <div class="code-box">
          <div class="code">{code}</div>
          <div class="code-expires">Expires in 10 minutes &middot; Do not share this code</div>
        </div>

        <div class="alert-box alert-warning">
          <div class="alert-title">Security Notice</div>
          <div class="alert-body">
            NEXUS will never ask for this code by phone or chat.
            If you did not create an account, ignore this email.
          </div>
        </div>

        <div class="divider"></div>
        <p style="font-size: 12px; color: #9CA3AF; margin: 0;">
          This code was requested for registration at NEXUS.
          If this was not you, no action is needed.
        </p>
    """

    text = f"""
NEXUS — Verify Your Account

Hi {full_name},

Your verification code is: {code}

This code expires in 10 minutes.
Do not share this code with anyone.

If you did not create a NEXUS account, ignore this email.
    """
    return send_email(to_email, subject, _base_template(content), text)


# ══════════════════════════════════════════════════════════════
# 2. WELCOME EMAIL (after successful verification)
# ══════════════════════════════════════════════════════════════
def send_welcome_email(to_email: str, full_name: str, plan: str = "Analyst") -> bool:
    subject = f"Welcome to NEXUS, {full_name.split()[0]}!"

    features_by_plan = {
        "Analyst": [
            "Real-time prices for 10 cryptocurrencies",
            "AI-powered sentiment analysis",
            "Anomaly detection alerts",
            "Technical Analysis charts",
            "Portfolio tracking",
        ],
        "Trader": [
            "Everything in Analyst",
            "AI Signals with trade execution",
            "Binance Testnet integration",
            "Price forecasting (14-day)",
            "Portfolio optimization",
            "Email and SMS alerts",
        ],
    }

    features = features_by_plan.get(plan, features_by_plan["Analyst"])
    features_html = "".join([
        f'<div class="feature-row"><span class="check">&#10003;</span><span class="feature-text">{f}</span></div>'
        for f in features
    ])

    content = f"""
        <h1>Welcome to NEXUS &#127881;</h1>
        <p>Hi {full_name.split()[0]},</p>
        <p>Your account is verified and ready. You are now on the
           <strong>{plan}</strong> plan with access to:</p>

        {features_html}

        <div class="divider"></div>

        <div class="stat-row">
          <div class="stat">
            <div class="stat-value">10</div>
            <div class="stat-label">Coins Tracked</div>
          </div>
          <div class="stat">
            <div class="stat-value">6</div>
            <div class="stat-label">AI Models</div>
          </div>
          <div class="stat">
            <div class="stat-value">15m</div>
            <div class="stat-label">Scan Interval</div>
          </div>
        </div>

        <div style="text-align: center; margin: 28px 0;">
          <a href="http://localhost:5173/login" class="btn">Sign In to NEXUS &rarr;</a>
        </div>

        <div class="divider"></div>
        <p style="font-size: 12px; color: #9CA3AF; margin: 0;">
          Need help? Reply to this email and we will get back to you.
        </p>
    """

    text = f"""
Welcome to NEXUS, {full_name}!

Your account is verified and ready on the {plan} plan.

Sign in at: http://localhost:5173/login

NEXUS — AI-Powered Cryptocurrency Intelligence Platform
    """
    return send_email(to_email, subject, _base_template(content), text)


# ══════════════════════════════════════════════════════════════
# 3. PASSWORD RESET CODE
# ══════════════════════════════════════════════════════════════
def send_password_reset_email(to_email: str, code: str, full_name: str) -> bool:
    subject = f"Reset your NEXUS password: {code}"

    content = f"""
        <h1>Reset your password</h1>
        <p>Hi {full_name.split()[0]},</p>
        <p>We received a request to reset your NEXUS password.
           Use the code below to create a new password.</p>

        <div class="code-box">
          <div class="code">{code}</div>
          <div class="code-expires">Expires in 10 minutes &middot; One-time use only</div>
        </div>

        <div class="alert-box alert-danger">
          <div class="alert-title">Did not request this?</div>
          <div class="alert-body">
            If you did not request a password reset, your account may be at risk.
            Change your password immediately and contact us.
          </div>
        </div>
    """

    text = f"""
NEXUS Password Reset

Hi {full_name},

Your password reset code is: {code}
This code expires in 10 minutes.

If you did not request this, ignore this email.
    """
    return send_email(to_email, subject, _base_template(content), text)


# ══════════════════════════════════════════════════════════════
# 4. UPGRADE REQUEST RECEIVED (to user)
# ══════════════════════════════════════════════════════════════
def send_upgrade_request_received(
    to_email: str, full_name: str,
    current_plan: str, requested_plan: str
) -> bool:
    subject = f"NEXUS: Your upgrade request to {requested_plan} is received"

    content = f"""
        <h1>Upgrade request received</h1>
        <p>Hi {full_name.split()[0]},</p>
        <p>We received your request to upgrade from
           <strong>{current_plan}</strong> to
           <strong>{requested_plan}</strong>.</p>

        <div class="stat-row">
          <div class="stat">
            <div class="stat-value" style="font-size:14px;">{current_plan}</div>
            <div class="stat-label">Current Plan</div>
          </div>
          <div class="stat" style="background: #0A0A0A;">
            <div class="stat-value" style="font-size:14px; color: #FFFFFF;">{requested_plan}</div>
            <div class="stat-label" style="color: rgba(255,255,255,0.4);">Requested Plan</div>
          </div>
        </div>

        <div class="alert-box alert-warning">
          <div class="alert-title">What happens next</div>
          <div class="alert-body">
            Our team will review your request and activate your plan
            within <strong>24 hours</strong>. You will receive a
            confirmation email once your account is upgraded.
            <br><br>
            Until then you have full access to your current {current_plan} features.
          </div>
        </div>

        <div style="text-align: center; margin: 24px 0;">
          <a href="http://localhost:5173/app/settings" class="btn-outline">View Plan Details &rarr;</a>
        </div>
    """

    text = f"""
NEXUS — Upgrade Request Received

Hi {full_name},

Your request to upgrade from {current_plan} to {requested_plan} has been received.
We will activate your plan within 24 hours.

NEXUS — AI-Powered Cryptocurrency Intelligence Platform
    """
    return send_email(to_email, subject, _base_template(content), text)


# ══════════════════════════════════════════════════════════════
# 5. UPGRADE APPROVED (to user)
# ══════════════════════════════════════════════════════════════
def send_upgrade_approved(
    to_email: str, full_name: str,
    new_plan: str, admin_note: str = None
) -> bool:
    subject = f"NEXUS: Your {new_plan} plan is now active!"

    plan_features = {
        "Trader ($29/mo)": [
            "AI Signals with one-click trade execution",
            "Binance Testnet trading integration",
            "All 8 chart timeframes (1m to 1W)",
            "Price forecasting (14-day Prophet model)",
            "Portfolio optimization (Markowitz)",
            "Decision Challenge Engine",
            "Email and SMS alerts",
        ],
        "Portfolio Manager": [
            "Everything in Trader",
            "Unlimited team members",
            "Role-based access control",
            "Complete audit trail",
            "Custom AI model integration",
            "Dedicated support channel",
        ],
        "Enterprise": [
            "Everything in Trader",
            "Unlimited team members",
            "Role-based access control",
            "Complete audit trail",
            "Custom AI model integration",
            "Dedicated support channel",
        ],
    }

    features = plan_features.get(new_plan, [])
    features_html = "".join([
        f'<div class="feature-row"><span class="check">&#10003;</span><span class="feature-text">{f}</span></div>'
        for f in features
    ])

    note_html = ""
    if admin_note:
        note_html = f"""
        <div class="alert-box alert-success">
          <div class="alert-title">Note from NEXUS Team</div>
          <div class="alert-body">{admin_note}</div>
        </div>
        """

    content = f"""
        <h1>Your plan has been upgraded! &#127881;</h1>
        <p>Hi {full_name.split()[0]},</p>
        <p>Great news! Your NEXUS account has been upgraded to
           <strong>{new_plan}</strong>.
           All features are now unlocked and ready to use.</p>

        {features_html}

        {note_html}

        <div style="text-align: center; margin: 28px 0;">
          <a href="http://localhost:5173/login" class="btn">Start Using {new_plan} Features &rarr;</a>
        </div>

        <div class="divider"></div>
        <p style="font-size: 12px; color: #9CA3AF; margin: 0;">
          Questions about your plan? Reply to this email.
        </p>
    """

    text = f"""
NEXUS — Plan Upgraded Successfully

Hi {full_name},

Your NEXUS plan has been upgraded to {new_plan}.
All features are now active.

Sign in at: http://localhost:5173/login

{f"Note: {admin_note}" if admin_note else ""}

NEXUS — AI-Powered Cryptocurrency Intelligence Platform
    """
    return send_email(to_email, subject, _base_template(content), text)


# ══════════════════════════════════════════════════════════════
# 6. UPGRADE REJECTED (to user)
# ══════════════════════════════════════════════════════════════
def send_upgrade_rejected(
    to_email: str, full_name: str,
    requested_plan: str, admin_note: str = None
) -> bool:
    subject = "NEXUS: Update on your upgrade request"

    note_html = ""
    if admin_note:
        note_html = f"""
        <div class="alert-box alert-warning">
          <div class="alert-title">Reason</div>
          <div class="alert-body">{admin_note}</div>
        </div>
        """

    content = f"""
        <h1>Update on your upgrade request</h1>
        <p>Hi {full_name.split()[0]},</p>
        <p>We were unable to process your upgrade request
           to <strong>{requested_plan}</strong> at this time.</p>

        {note_html}

        <p>You can still submit a new request at any time from your settings page.
           If you have questions, reply to this email and we will help you.</p>

        <div style="text-align: center; margin: 24px 0;">
          <a href="http://localhost:5173/app/settings" class="btn-outline">View Plan Options &rarr;</a>
        </div>
    """

    text = f"""
NEXUS — Upgrade Request Update

Hi {full_name},

Your request to upgrade to {requested_plan} was not approved at this time.
{f"Reason: {admin_note}" if admin_note else ""}

You can submit a new request from Settings.
Reply to this email with any questions.

NEXUS — AI-Powered Cryptocurrency Intelligence Platform
    """
    return send_email(to_email, subject, _base_template(content), text)


# ══════════════════════════════════════════════════════════════
# 7. ANOMALY ALERT EMAIL
# ══════════════════════════════════════════════════════════════
def send_anomaly_alert_email(
    to_email: str, full_name: str,
    coin: str, score: float,
    severity: str, description: str
) -> bool:
    subject = f"NEXUS ALERT: {coin} anomaly detected — Severity {severity.upper()}"

    severity_colors = {
        "critical": ("alert-danger",  "CRITICAL", "#DC2626"),
        "high":     ("alert-danger",  "HIGH",     "#DC2626"),
        "medium":   ("alert-warning", "MEDIUM",   "#D97706"),
        "low":      ("alert-warning", "LOW",      "#D97706"),
    }
    alert_class, severity_label, color = severity_colors.get(
        severity.lower(), ("alert-warning", severity.upper(), "#D97706")
    )

    content = f"""
        <h1>Anomaly Detected</h1>
        <p>Hi {full_name.split()[0]},</p>
        <p>The NEXUS Isolation Forest model has detected an unusual
           market event for <strong>{coin}</strong>.</p>

        <div class="stat-row">
          <div class="stat">
            <div class="stat-value">{coin}</div>
            <div class="stat-label">Coin</div>
          </div>
          <div class="stat">
            <div class="stat-value" style="color: {color};">{score:.2f}</div>
            <div class="stat-label">Anomaly Score</div>
          </div>
          <div class="stat">
            <div class="stat-value" style="color: {color}; font-size: 14px;">{severity_label}</div>
            <div class="stat-label">Severity</div>
          </div>
        </div>

        <div class="alert-box {alert_class}">
          <div class="alert-title">Detection Details</div>
          <div class="alert-body">{description}</div>
        </div>

        <p>Review this alert and decide whether to take action.
           The anomaly score ranges from 0 (normal) to 1 (extreme anomaly).</p>

        <div style="text-align: center; margin: 24px 0;">
          <a href="http://localhost:5173/app/anomaly" class="btn">View Anomaly Monitor &rarr;</a>
        </div>

        <div class="divider"></div>
        <p style="font-size: 12px; color: #9CA3AF; margin: 0;">
          This alert was generated by NEXUS Isolation Forest ML model.
          To disable alerts go to Settings &rarr; Notifications.
        </p>
    """

    text = f"""
NEXUS ALERT: {coin} Anomaly Detected

Severity: {severity.upper()}
Anomaly Score: {score:.2f}
Details: {description}

View at: http://localhost:5173/app/anomaly

NEXUS — AI-Powered Cryptocurrency Intelligence Platform
    """
    return send_email(to_email, subject, _base_template(content), text)


# ══════════════════════════════════════════════════════════════
# 8. ADMIN NOTIFICATION (new upgrade request)
# ══════════════════════════════════════════════════════════════
def send_admin_upgrade_notification(
    admin_email: str,
    user_name: str, user_email: str,
    current_plan: str, requested_plan: str,
    request_id: int
) -> bool:
    subject = f"NEXUS Admin: Upgrade request #{request_id} from {user_name}"

    content = f"""
        <h1>New Upgrade Request</h1>
        <p>A user has requested a plan upgrade and needs your review.</p>

        <div class="stat-row">
          <div class="stat">
            <div class="stat-value" style="font-size:13px;">{user_name}</div>
            <div class="stat-label">User</div>
          </div>
          <div class="stat">
            <div class="stat-value" style="font-size:12px;">{current_plan}</div>
            <div class="stat-label">Current Plan</div>
          </div>
          <div class="stat" style="background: #0A0A0A;">
            <div class="stat-value" style="font-size:12px; color: #FFFFFF;">{requested_plan}</div>
            <div class="stat-label" style="color: rgba(255,255,255,0.4);">Requested</div>
          </div>
        </div>

        <p class="mono" style="font-size: 13px; color: #4B5563;">
          Email: {user_email}
        </p>

        <div style="text-align: center; margin: 24px 0;">
          <a href="http://localhost:5174/upgrades" class="btn">Review in Admin Panel &rarr;</a>
        </div>

        <div class="divider"></div>
        <p style="font-size: 12px; color: #9CA3AF; margin: 0;">
          Request ID: #{request_id} &middot;
          Go to Admin Panel &rarr; Upgrade Requests to approve or reject.
        </p>
    """

    text = f"""
NEXUS Admin: New Upgrade Request #{request_id}

User: {user_name} ({user_email})
Current Plan: {current_plan}
Requested Plan: {requested_plan}

Review at: http://localhost:5174/upgrades

NEXUS Admin Panel
    """
    return send_email(admin_email, subject, _base_template(content), text)


# ══════════════════════════════════════════════════════════════
# 9. ACCOUNT DISABLED NOTIFICATION
# ══════════════════════════════════════════════════════════════
def send_account_disabled_email(
    to_email: str, full_name: str,
    reason: str = None
) -> bool:
    subject = "Important: Your NEXUS account has been suspended"

    note_html = ""
    if reason:
        note_html = f"""
        <div class="alert-box alert-danger">
          <div class="alert-title">Reason</div>
          <div class="alert-body">{reason}</div>
        </div>
        """

    content = f"""
        <h1>Account Suspended</h1>
        <p>Hi {full_name.split()[0]},</p>
        <p>Your NEXUS account has been temporarily suspended.</p>

        {note_html}

        <p>If you believe this is a mistake, please reply to this email
           and our team will review your case within 24 hours.</p>
    """

    text = f"""
NEXUS — Account Suspended

Hi {full_name},

Your NEXUS account has been suspended.
{f"Reason: {reason}" if reason else ""}

Reply to this email to appeal this decision.
    """
    return send_email(to_email, subject, _base_template(content), text)


# ══════════════════════════════════════════════════════════════
# 10. ACCOUNT RE-ENABLED NOTIFICATION
# ══════════════════════════════════════════════════════════════
def send_account_enabled_email(to_email: str, full_name: str) -> bool:
    subject = "NEXUS: Your account has been reactivated"

    content = f"""
        <h1>Account Reactivated</h1>
        <p>Hi {full_name.split()[0]},</p>
        <p>Your NEXUS account has been reactivated.
           You can now sign in and use all features of your plan.</p>

        <div class="alert-box alert-success">
          <div class="alert-title">Account Status</div>
          <div class="alert-body">
            Your account is now active.
            All your data and settings have been preserved.
          </div>
        </div>

        <div style="text-align: center; margin: 24px 0;">
          <a href="http://localhost:5173/login" class="btn">Sign In to NEXUS &rarr;</a>
        </div>
    """

    text = f"""
NEXUS — Account Reactivated

Hi {full_name},

Your NEXUS account has been reactivated.

Sign in at: http://localhost:5173/login
    """
    return send_email(to_email, subject, _base_template(content), text)


# ══════════════════════════════════════════════════════════════
# 11. TRADE EXECUTED NOTIFICATION
# ══════════════════════════════════════════════════════════════
def send_trade_email(
    to_email:   str,
    full_name:  str,
    symbol:     str,
    side:       str,
    order_type: str,
    quantity:   float,
    price,
    order_id:   int,
    status:     str,
) -> bool:
    side_color  = "#16A34A" if side == "BUY" else "#DC2626"
    side_bg     = "rgba(22,163,74,0.06)" if side == "BUY" else "rgba(220,38,38,0.06)"
    side_border = "rgba(22,163,74,0.2)"  if side == "BUY" else "rgba(220,38,38,0.2)"
    price_str   = f"${float(price):,.2f}" if price else "Market Price"
    subject     = f"NEXUS: {side} {quantity} {symbol} order placed - #{order_id}"

    content = f"""
        <h1>Trade Order Placed</h1>
        <p>Hi {full_name.split()[0]},</p>
        <p>Your order has been submitted to <strong>Binance Testnet</strong> successfully.</p>

        <div style="background:{side_bg};border:1px solid {side_border};
                    border-radius:10px;padding:20px 24px;margin:20px 0;text-align:center;">
          <div style="font-size:32px;font-weight:900;color:{side_color};
                      letter-spacing:-1px;font-family:monospace;">
            {side} {quantity} {symbol}
          </div>
          <div style="font-size:13px;color:#4B5563;margin-top:6px;">
            {order_type} order &middot; {price_str}
          </div>
        </div>

        <div class="stat-row">
          <div class="stat">
            <div class="stat-value">{symbol}</div>
            <div class="stat-label">Asset</div>
          </div>
          <div class="stat">
            <div class="stat-value" style="color:{side_color};">{side}</div>
            <div class="stat-label">Direction</div>
          </div>
          <div class="stat">
            <div class="stat-value">{quantity}</div>
            <div class="stat-label">Quantity</div>
          </div>
          <div class="stat">
            <div class="stat-value">{price_str}</div>
            <div class="stat-label">Price</div>
          </div>
        </div>

        <div class="alert-box alert-success">
          <div class="alert-title">Order #{order_id} &middot; {status}</div>
          <div class="alert-body">
            This trade was placed on Binance Testnet - simulated funds only.
            No real money is at risk.
          </div>
        </div>

        <div style="text-align: center; margin: 24px 0;">
          <a href="http://localhost:5173/app/trading" class="btn">View Order History &rarr;</a>
        </div>

        <div class="divider"></div>
        <p style="font-size: 12px; color: #9CA3AF; margin: 0;">
          NEXUS Binance Testnet Integration &middot; Fake money only.
        </p>
    """

    text = f"""
NEXUS: Trade Order Placed

{side} {quantity} {symbol} @ {price_str}
Order Type: {order_type}
Order ID:   #{order_id}
Status:     {status}

View your orders: http://localhost:5173/app/trading

NEXUS - AI-Powered Cryptocurrency Intelligence Platform
Binance Testnet - No real funds at risk.
    """
    return send_email(to_email, subject, _base_template(content), text)
