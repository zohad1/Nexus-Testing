from fastapi import APIRouter
from pydantic import BaseModel, validator
from typing import Optional

router = APIRouter()


class EnterpriseInquiry(BaseModel):
    full_name:       str
    company:         str
    email:           str
    phone:           Optional[str] = None
    team_size:       str
    trading_volume:  Optional[str] = None
    requirements:    str
    referral_source: Optional[str] = None

    @validator("full_name")
    def validate_name(cls, v):
        if len(v.strip()) < 2:
            raise ValueError("Name must be at least 2 characters")
        return v.strip()

    @validator("company")
    def validate_company(cls, v):
        if len(v.strip()) < 2:
            raise ValueError("Company name required")
        return v.strip()

    @validator("email")
    def validate_email(cls, v):
        if "@" not in v or "." not in v:
            raise ValueError("Invalid email address")
        return v.strip().lower()

    @validator("requirements")
    def validate_requirements(cls, v):
        if len(v.strip()) < 20:
            raise ValueError("Please describe your requirements (min 20 characters)")
        return v.strip()


@router.post("/contact")
async def enterprise_contact(body: EnterpriseInquiry):
    """
    Handle enterprise inquiry form submission.
    Sends email to NEXUS team and confirmation to the user.
    """
    import smtplib
    from email.mime.text import MIMEText
    from email.mime.multipart import MIMEMultipart
    from config import settings

    NEXUS_EMAIL = "nexusaiofficial0@gmail.com"

    # ── Email to NEXUS team ───────────────────────────────────────
    nexus_html = f"""
<!DOCTYPE html>
<html>
<head>
<style>
  body {{ font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #F8F9FA; margin: 0; padding: 40px 20px; }}
  .container {{ max-width: 560px; margin: 0 auto; }}
  .header {{ background: #0A0A0A; padding: 28px 32px; border-radius: 10px 10px 0 0; }}
  .logo {{ color: #FFFFFF; font-size: 18px; font-weight: 800; letter-spacing: -0.5px; }}
  .badge {{ display: inline-block; background: rgba(255,255,255,0.12); color: rgba(255,255,255,0.7); padding: 3px 10px; border-radius: 20px; font-size: 11px; margin-left: 10px; font-family: monospace; letter-spacing: 0.06em; }}
  .body {{ background: #FFFFFF; padding: 32px; border: 1px solid rgba(0,0,0,0.08); border-top: none; }}
  .footer {{ background: #F8F9FA; padding: 18px 32px; border-radius: 0 0 10px 10px; border: 1px solid rgba(0,0,0,0.06); border-top: none; }}
  h2 {{ font-size: 20px; font-weight: 700; color: #0A0A0A; margin: 0 0 24px; }}
  .field {{ margin-bottom: 16px; padding-bottom: 16px; border-bottom: 1px solid rgba(0,0,0,0.06); }}
  .field:last-child {{ border-bottom: none; margin-bottom: 0; padding-bottom: 0; }}
  .label {{ font-size: 10px; font-weight: 700; color: #9CA3AF; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 4px; }}
  .value {{ font-size: 14px; color: #0A0A0A; font-weight: 500; line-height: 1.5; }}
  .requirements {{ background: #F8F9FA; border-radius: 6px; padding: 14px; font-size: 13px; color: #374151; line-height: 1.7; white-space: pre-wrap; border: 1px solid rgba(0,0,0,0.06); }}
  .footer-text {{ font-size: 11px; color: #9CA3AF; line-height: 1.6; }}
</style>
</head>
<body>
  <div class="container">
    <div class="header">
      <span class="logo">NEXUS</span>
      <span class="badge">NEW ENTERPRISE INQUIRY</span>
    </div>
    <div class="body">
      <h2>&#127970; New Enterprise Inquiry</h2>

      <div class="field">
        <div class="label">Full Name</div>
        <div class="value">{body.full_name}</div>
      </div>
      <div class="field">
        <div class="label">Company / Organization</div>
        <div class="value">{body.company}</div>
      </div>
      <div class="field">
        <div class="label">Email Address</div>
        <div class="value">{body.email}</div>
      </div>
      <div class="field">
        <div class="label">Phone Number</div>
        <div class="value">{body.phone or 'Not provided'}</div>
      </div>
      <div class="field">
        <div class="label">Team Size</div>
        <div class="value">{body.team_size}</div>
      </div>
      <div class="field">
        <div class="label">Monthly Trading Volume</div>
        <div class="value">{body.trading_volume or 'Not provided'}</div>
      </div>
      <div class="field">
        <div class="label">How They Found Us</div>
        <div class="value">{body.referral_source or 'Not provided'}</div>
      </div>
      <div class="field">
        <div class="label">Requirements &amp; Use Case</div>
        <div class="requirements">{body.requirements}</div>
      </div>
    </div>
    <div class="footer">
      <div class="footer-text">
        Reply directly to <strong>{body.email}</strong> to respond to this inquiry.<br>
        NEXUS AI Intelligence Platform &middot; nexusaiofficial0@gmail.com
      </div>
    </div>
  </div>
</body>
</html>
"""

    # ── Confirmation email to user ────────────────────────────────
    first_name = body.full_name.split()[0]
    contact_line = body.email
    if body.phone:
        contact_line += f" or {body.phone}"

    features_html = "".join([
        f'<div class="check-item">&#10003; {f}</div>'
        for f in [
            "Everything in Trader plan",
            "Unlimited team members",
            "Role-based access control",
            "Custom AI model integration",
            "Complete audit trail and reporting",
            "Dedicated support channel",
            "SLA guarantee",
        ]
    ])

    user_html = f"""
<!DOCTYPE html>
<html>
<head>
<style>
  body {{ font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #F8F9FA; margin: 0; padding: 40px 20px; }}
  .container {{ max-width: 560px; margin: 0 auto; }}
  .header {{ background: #0A0A0A; padding: 28px 32px; border-radius: 10px 10px 0 0; }}
  .logo {{ color: #FFFFFF; font-size: 18px; font-weight: 800; letter-spacing: -0.5px; }}
  .body {{ background: #FFFFFF; padding: 32px; border: 1px solid rgba(0,0,0,0.08); border-top: none; }}
  .footer {{ background: #F8F9FA; padding: 18px 32px; border-radius: 0 0 10px 10px; border: 1px solid rgba(0,0,0,0.06); border-top: none; }}
  h2 {{ font-size: 20px; font-weight: 700; color: #0A0A0A; margin: 0 0 8px; }}
  p {{ font-size: 14px; color: #4B5563; line-height: 1.7; margin: 0 0 16px; }}
  .timeline {{ border-left: 2px solid #0A0A0A; padding-left: 18px; margin: 20px 0; }}
  .tl-item {{ margin-bottom: 16px; }}
  .tl-item:last-child {{ margin-bottom: 0; }}
  .tl-label {{ font-size: 10px; font-weight: 700; color: #9CA3AF; text-transform: uppercase; letter-spacing: 0.08em; }}
  .tl-text {{ font-size: 13px; color: #374151; margin-top: 3px; }}
  .checklist {{ background: #F8F9FA; border-radius: 8px; padding: 16px 20px; margin: 20px 0; border: 1px solid rgba(0,0,0,0.06); }}
  .check-label {{ font-size: 10px; font-weight: 700; color: #9CA3AF; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 10px; }}
  .check-item {{ font-size: 13px; color: #374151; margin-bottom: 8px; line-height: 1.4; }}
  .check-item:last-child {{ margin-bottom: 0; }}
  .footer-text {{ font-size: 11px; color: #9CA3AF; line-height: 1.6; }}
</style>
</head>
<body>
  <div class="container">
    <div class="header">
      <span class="logo">NEXUS</span>
    </div>
    <div class="body">
      <h2>We received your inquiry &#10003;</h2>
      <p style="margin-bottom: 6px;">Hi {first_name},</p>
      <p>
        Thank you for your interest in NEXUS Enterprise.
        We have received your inquiry for <strong>{body.company}</strong>
        and our team will review it shortly.
      </p>

      <div class="timeline">
        <div class="tl-item">
          <div class="tl-label">Today</div>
          <div class="tl-text">Inquiry received and queued for review</div>
        </div>
        <div class="tl-item">
          <div class="tl-label">Within 24 hours</div>
          <div class="tl-text">Our team reviews your requirements</div>
        </div>
        <div class="tl-item">
          <div class="tl-label">Response</div>
          <div class="tl-text">We contact you at {contact_line}</div>
        </div>
      </div>

      <div class="checklist">
        <div class="check-label">Enterprise includes</div>
        {features_html}
      </div>

      <p style="font-size: 13px; color: #9CA3AF; margin-bottom: 0;">
        If you have urgent questions, email us directly at
        <strong>nexusaiofficial0@gmail.com</strong>
      </p>
    </div>
    <div class="footer">
      <div class="footer-text">
        This confirmation was sent because you submitted an Enterprise inquiry at nexus.app<br>
        &copy; 2026 NEXUS Intelligence. All rights reserved.
      </div>
    </div>
  </div>
</body>
</html>
"""

    # ── Log the inquiry regardless of email config ────────────────
    print(f"[Enterprise] New inquiry: {body.full_name} | {body.company} | {body.email} | {body.team_size}")

    if not settings.MAIL_USERNAME or not settings.MAIL_PASSWORD:
        print(f"[Enterprise] Email not configured — inquiry logged only")
        return {
            "status":  "success",
            "message": "Inquiry received. We will contact you shortly.",
        }

    sent_to_nexus = False
    sent_to_user  = False

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"]  = f"\U0001f3e2 Enterprise Inquiry: {body.company} — {body.full_name}"
        msg["From"]     = f"NEXUS Platform <{settings.MAIL_FROM}>"
        msg["To"]       = NEXUS_EMAIL
        msg["Reply-To"] = body.email
        msg.attach(MIMEText(nexus_html, "html"))

        with smtplib.SMTP(settings.MAIL_SERVER, settings.MAIL_PORT) as server:
            server.ehlo()
            server.starttls()
            server.login(settings.MAIL_USERNAME, settings.MAIL_PASSWORD)
            server.sendmail(settings.MAIL_FROM, NEXUS_EMAIL, msg.as_string())
        sent_to_nexus = True
        print(f"[Enterprise] Inquiry email sent to NEXUS team")

    except Exception as e:
        print(f"[Enterprise] Failed to send to NEXUS: {e}")

    try:
        msg2 = MIMEMultipart("alternative")
        msg2["Subject"] = "NEXUS Enterprise — We received your inquiry"
        msg2["From"]    = f"NEXUS Platform <{settings.MAIL_FROM}>"
        msg2["To"]      = body.email
        msg2.attach(MIMEText(user_html, "html"))

        with smtplib.SMTP(settings.MAIL_SERVER, settings.MAIL_PORT) as server:
            server.ehlo()
            server.starttls()
            server.login(settings.MAIL_USERNAME, settings.MAIL_PASSWORD)
            server.sendmail(settings.MAIL_FROM, body.email, msg2.as_string())
        sent_to_user = True
        print(f"[Enterprise] Confirmation sent to {body.email}")

    except Exception as e:
        print(f"[Enterprise] Failed to send confirmation: {e}")

    return {
        "status":        "success",
        "message":       "Inquiry received. We will contact you within 24 hours.",
        "sent_to_team":  sent_to_nexus,
        "sent_to_user":  sent_to_user,
    }
