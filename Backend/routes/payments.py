import stripe
import logging
from fastapi import APIRouter, Depends, HTTPException, Request, Header
from sqlalchemy.orm import Session
from typing import Optional

from dependencies import get_db, get_current_user
from models.user import User
from config import settings

router = APIRouter()
logger = logging.getLogger("nexus.payments")

PLAN_PRICES = {
    "trader": {
        "amount":      2900,
        "currency":    "usd",
        "name":        "NEXUS Trader Plan",
        "description": "AI Signals, Binance Integration, Forecasting, Portfolio Optimization",
        "interval":    "month",
    }
}


def _configure_stripe():
    if not settings.STRIPE_SECRET_KEY:
        raise HTTPException(
            status_code=503,
            detail="Stripe not configured. Add STRIPE_SECRET_KEY to .env"
        )
    stripe.api_key = settings.STRIPE_SECRET_KEY


@router.post("/create-checkout-session")
async def create_checkout_session(
    plan:         str,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    _configure_stripe()

    if plan not in PLAN_PRICES:
        raise HTTPException(status_code=400, detail=f"Invalid plan: {plan}")

    if current_user.role == plan or current_user.role in ("admin", "portfolio_manager"):
        raise HTTPException(
            status_code=400,
            detail="You already have this plan or higher"
        )

    price_data  = PLAN_PRICES[plan]
    FRONTEND    = settings.FRONTEND_URL
    success_url = f"{FRONTEND}/payment/success?session_id={{CHECKOUT_SESSION_ID}}&plan={plan}"
    cancel_url  = f"{FRONTEND}/app/settings/plan?cancelled=true"

    try:
        session = stripe.checkout.Session.create(
            payment_method_types=["card"],
            mode="subscription",
            customer_email=current_user.email,
            line_items=[{
                "price_data": {
                    "currency":     price_data["currency"],
                    "product_data": {
                        "name":        price_data["name"],
                        "description": price_data["description"],
                    },
                    "unit_amount": price_data["amount"],
                    "recurring":   {"interval": price_data["interval"]},
                },
                "quantity": 1,
            }],
            success_url=success_url,
            cancel_url=cancel_url,
            metadata={
                "user_id":    str(current_user.id),
                "user_email": current_user.email,
                "plan":       plan,
                "nexus":      "true",
            },
        )

        logger.info(f"Checkout session created: {current_user.email} → {plan}")
        return {"checkout_url": session.url, "session_id": session.id}

    except stripe.StripeError as e:
        logger.error(f"Stripe error: {e}")
        raise HTTPException(status_code=400, detail=f"Payment setup failed: {str(e)}")


@router.get("/verify-payment")
async def verify_payment(
    session_id:   str,
    plan:         str,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    _configure_stripe()

    try:
        session = stripe.checkout.Session.retrieve(session_id)
    except stripe.StripeError as e:
        raise HTTPException(status_code=400, detail=f"Could not verify payment: {str(e)}")

    metadata   = session.metadata._to_dict_recursive() if session.metadata else {}
    user_email = metadata.get("user_email", "")
    if user_email != current_user.email:
        raise HTTPException(status_code=403, detail="Payment session does not match your account")

    if session.status != "complete" or session.payment_status != "paid":
        return {
            "status":         "pending",
            "message":        "Payment not completed yet",
            "payment_status": session.payment_status,
        }

    paid_plan = metadata.get("plan", "")
    if paid_plan not in PLAN_PRICES:
        raise HTTPException(status_code=400, detail="Invalid plan in payment metadata")

    old_role = current_user.role
    if paid_plan == "trader":
        current_user.role = "trader"

    try:
        db.commit()
        db.refresh(current_user)
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to upgrade account")

    try:
        from services.audit_service import log_action
        log_action(
            db, "PLAN_UPGRADED_STRIPE", user_id=current_user.id,
            details=f"Stripe payment verified. {old_role} → {paid_plan}. Session: {session_id}",
        )
    except Exception:
        pass

    try:
        from services.email_service import send_upgrade_approved
        send_upgrade_approved(
            to_email=current_user.email,
            full_name=current_user.full_name,
            new_plan="Trader",
            admin_note="Payment processed via Stripe. Welcome to NEXUS Trader!",
        )
    except Exception:
        pass

    try:
        from services.notification_service import create_payment_notification
        create_payment_notification(
            db=db, user_id=current_user.id,
            action="upgraded", plan=paid_plan,
        )
    except Exception:
        pass

    logger.info(f"User {current_user.email} upgraded to {paid_plan} via Stripe")
    return {
        "status":   "success",
        "message":  f"Account upgraded to {paid_plan.capitalize()} successfully",
        "old_role": old_role,
        "new_role": current_user.role,
        "plan":     paid_plan,
    }


@router.post("/webhook")
async def stripe_webhook(
    request:          Request,
    stripe_signature: Optional[str] = Header(None),
    db:               Session = Depends(get_db),
):
    _configure_stripe()
    payload = await request.body()

    if not settings.STRIPE_WEBHOOK_SECRET:
        logger.warning("Webhook secret not configured — skipping signature check")
        try:
            event = stripe.Event.construct_from(
                stripe.util.convert_to_stripe_object(
                    stripe.util.json.loads(payload)
                ),
                stripe.api_key,
            )
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))
    else:
        try:
            event = stripe.Webhook.construct_event(
                payload, stripe_signature, settings.STRIPE_WEBHOOK_SECRET
            )
        except stripe.SignatureVerificationError:
            raise HTTPException(status_code=400, detail="Invalid webhook signature")

    if event.type in ["checkout.session.completed", "payment_intent.succeeded"]:
        obj      = event.data.object
        raw_meta   = getattr(obj, "metadata", None)
        meta       = raw_meta._to_dict_recursive() if raw_meta else {}
        user_email = meta.get("user_email")
        plan       = meta.get("plan")

        if user_email and plan and plan in PLAN_PRICES:
            user = db.query(User).filter(User.email == user_email).first()
            if user:
                user.role = plan
                try:
                    db.commit()
                    logger.info(f"Webhook: {user_email} upgraded to {plan}")
                except Exception:
                    db.rollback()

    return {"received": True}


@router.post("/cancel-subscription")
async def cancel_subscription(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    if current_user.role not in ["trader", "enterprise"]:
        raise HTTPException(
            status_code=400,
            detail="You do not have an active paid subscription to cancel."
        )

    old_role = current_user.role
    current_user.role = "analyst"

    try:
        db.commit()
        db.refresh(current_user)
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to cancel subscription. Please try again.")

    try:
        from services.audit_service import log_action
        log_action(
            db=db,
            action="SUBSCRIPTION_CANCELLED",
            user_id=current_user.id,
            details=f"User cancelled {old_role} subscription. Downgraded to analyst.",
        )
    except Exception:
        pass

    try:
        from services.email_service import send_email, _base_template

        first_name = (current_user.full_name or "there").split()[0]
        content = f"""
            <h1>Subscription Cancelled</h1>
            <p>Hi {first_name},</p>
            <p>
                Your NEXUS <strong>{old_role.capitalize()}</strong> subscription
                has been cancelled successfully.
            </p>

            <div class="alert-box alert-warning">
                <div class="alert-title">What happens now</div>
                <div class="alert-body">
                    Your account has been downgraded to the
                    <strong>Analyst (Free)</strong> plan.
                    You will no longer have access to:
                    AI Signals, Binance Trading, Price Forecasting,
                    Portfolio Optimization, and Decision Engine.
                    <br><br>
                    Your portfolio data and settings have been preserved.
                    You can resubscribe at any time to restore access.
                </div>
            </div>

            <div class="stat-row">
                <div class="stat">
                    <div class="stat-value" style="font-size:14px;">{old_role.capitalize()}</div>
                    <div class="stat-label">Previous Plan</div>
                </div>
                <div class="stat" style="background:#0A0A0A;">
                    <div class="stat-value" style="font-size:14px;color:#FFFFFF;">Analyst</div>
                    <div class="stat-label" style="color:rgba(255,255,255,0.4);">Current Plan</div>
                </div>
            </div>

            <div style="text-align:center;margin:28px 0;">
                <a href="{settings.FRONTEND_URL}/app/settings/plan" class="btn">
                    Resubscribe Anytime →
                </a>
            </div>

            <div class="divider"></div>
            <p style="font-size:12px;color:#9CA3AF;margin:0;">
                If you cancelled by mistake you can resubscribe immediately
                from Settings → Plan &amp; Billing.
                Questions? Email nexusaiofficial0@gmail.com
            </p>
        """

        text = f"""NEXUS — Subscription Cancelled

Hi {current_user.full_name or "there"},

Your NEXUS {old_role.capitalize()} subscription has been cancelled.
Your account is now on the Analyst (Free) plan.

You can resubscribe anytime at:
{settings.FRONTEND_URL}/app/settings/plan

Questions? nexusaiofficial0@gmail.com
"""
        send_email(
            to_email=current_user.email,
            subject="NEXUS: Subscription Cancelled",
            html_body=_base_template(content),
            text_body=text,
        )
    except Exception as e:
        logger.warning(f"Cancellation email failed: {e}")

    try:
        from services.notification_service import create_payment_notification
        create_payment_notification(
            db=db, user_id=current_user.id,
            action="cancelled", plan=old_role,
        )
    except Exception:
        pass

    logger.info(f"Subscription cancelled: {current_user.email} {old_role} → analyst")
    return {
        "status":   "cancelled",
        "message":  "Subscription cancelled. Your account is now on the free Analyst plan.",
        "old_role": old_role,
        "new_role": "analyst",
    }


@router.get("/subscription-status")
def get_subscription_status(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    try:
        db.refresh(current_user)
    except Exception:
        pass

    role    = current_user.role or "analyst"
    is_paid = role in ["trader", "enterprise", "admin"]

    plan_info = {
        "analyst":   {"name": "Analyst (Free)", "price": "$0",  "interval": "forever",   "can_cancel": False},
        "trader":    {"name": "Trader",          "price": "$29", "interval": "per month", "can_cancel": True},
        "admin":     {"name": "Administrator",   "price": "N/A", "interval": "",          "can_cancel": False},
    }
    info = plan_info.get(role, plan_info["analyst"])

    return {
        "role":       role,
        "is_paid":    is_paid,
        "can_cancel": info["can_cancel"],
        "plan_name":  info["name"],
        "price":      info["price"],
        "interval":   info["interval"],
    }


@router.get("/config")
def get_payment_config(current_user: User = Depends(get_current_user)):
    return {
        "publishable_key": settings.STRIPE_PUBLISHABLE_KEY,
        "plans":           PLAN_PRICES,
    }
