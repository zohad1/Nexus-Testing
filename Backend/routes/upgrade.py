from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime

from dependencies import get_db, get_current_user, require_admin
from models.user import User
from models.upgrade_request import UpgradeRequest
from schemas.upgrade import (
    UpgradeRequestCreate,
    UpgradeRequestResponse,
    ReviewUpgradeRequest
)
from services.audit_service import log_action
from services.email_service import (
    send_upgrade_request_received,
    send_upgrade_approved,
    send_upgrade_rejected,
    send_admin_upgrade_notification,
)

router = APIRouter()

PLAN_HIERARCHY = {
    "analyst":           1,
    "trader":            2,
    "portfolio_manager": 3,
    "admin":             4,
}

PLAN_DISPLAY = {
    "analyst":           "Analyst (Free)",
    "trader":            "Trader ($29/mo)",
    "portfolio_manager": "Portfolio Manager",
    "admin":             "Enterprise",
}


@router.post("/request", response_model=UpgradeRequestResponse)
def request_upgrade(
    body:         UpgradeRequestCreate,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db)
):
    """Request a plan upgrade. User submits request — admin approves manually."""
    current_level   = PLAN_HIERARCHY.get(current_user.role, 0)
    requested_level = PLAN_HIERARCHY.get(body.requested_role, 0)

    if requested_level <= current_level:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"You are already on {PLAN_DISPLAY.get(current_user.role)} or higher"
        )

    existing = db.query(UpgradeRequest).filter(
        UpgradeRequest.user_id == current_user.id,
        UpgradeRequest.status  == "pending"
    ).first()

    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You already have a pending upgrade request. Please wait for admin review."
        )

    req = UpgradeRequest(
        user_id        = current_user.id,
        user_email     = current_user.email,
        user_name      = current_user.full_name,
        current_role   = current_user.role,
        requested_role = body.requested_role,
        status         = "pending",
    )
    db.add(req)
    db.commit()
    db.refresh(req)

    try:
        send_admin_upgrade_notification(
            admin_email    = "admin@nexus.app",
            user_name      = current_user.full_name,
            user_email     = current_user.email,
            current_plan   = PLAN_DISPLAY.get(current_user.role),
            requested_plan = PLAN_DISPLAY.get(body.requested_role),
            request_id     = req.id,
        )
        send_upgrade_request_received(
            to_email       = current_user.email,
            full_name      = current_user.full_name,
            current_plan   = PLAN_DISPLAY.get(current_user.role),
            requested_plan = PLAN_DISPLAY.get(body.requested_role),
        )
    except Exception:
        pass

    log_action(
        db,
        action  = "UPGRADE_REQUESTED",
        user_id = current_user.id,
        details = f"Requested upgrade to {body.requested_role}"
    )

    return req


@router.get("/my-request")
def get_my_request(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db)
):
    """Get current user's latest upgrade request status."""
    req = db.query(UpgradeRequest).filter(
        UpgradeRequest.user_id == current_user.id
    ).order_by(
        UpgradeRequest.created_at.desc()
    ).first()

    if not req:
        return {"has_request": False, "status": None}

    return {
        "has_request":    True,
        "status":         req.status,
        "requested_role": req.requested_role,
        "requested_plan": PLAN_DISPLAY.get(req.requested_role),
        "admin_note":     req.admin_note,
        "created_at":     req.created_at.isoformat(),
    }


@router.get("/all", dependencies=[Depends(require_admin)])
def get_all_requests(
    status_filter: str = "pending",
    db: Session        = Depends(get_db)
):
    """Get all upgrade requests. Admin only."""
    query = db.query(UpgradeRequest)
    if status_filter != "all":
        query = query.filter(UpgradeRequest.status == status_filter)

    requests = query.order_by(
        UpgradeRequest.created_at.desc()
    ).all()

    return {
        "requests": [
            {
                "id":             r.id,
                "user_id":        r.user_id,
                "user_email":     r.user_email,
                "user_name":      r.user_name,
                "current_role":   r.current_role,
                "current_plan":   PLAN_DISPLAY.get(r.current_role),
                "requested_role": r.requested_role,
                "requested_plan": PLAN_DISPLAY.get(r.requested_role),
                "status":         r.status,
                "admin_note":     r.admin_note,
                "created_at":     r.created_at.isoformat(),
            }
            for r in requests
        ],
        "count": len(requests),
    }


@router.post("/{request_id}/review", dependencies=[Depends(require_admin)])
def review_request(
    request_id:   int,
    body:         ReviewUpgradeRequest,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db)
):
    """Approve or reject an upgrade request. Admin only. On approval: user role updated immediately."""
    req = db.query(UpgradeRequest).filter(
        UpgradeRequest.id == request_id
    ).first()

    if not req:
        raise HTTPException(status_code=404, detail="Request not found")

    if req.status != "pending":
        raise HTTPException(
            status_code=400,
            detail=f"Request already {req.status}"
        )

    req.status      = body.status
    req.admin_note  = body.admin_note
    req.reviewed_by = current_user.id
    req.reviewed_at = datetime.utcnow()

    if body.status == "approved":
        user = db.query(User).filter(User.id == req.user_id).first()
        if user:
            user.role = req.requested_role
            try:
                send_upgrade_approved(
                    to_email   = req.user_email,
                    full_name  = req.user_name,
                    new_plan   = PLAN_DISPLAY.get(req.requested_role),
                    admin_note = body.admin_note,
                )
            except Exception:
                pass
    else:
        try:
            send_upgrade_rejected(
                to_email       = req.user_email,
                full_name      = req.user_name,
                requested_plan = PLAN_DISPLAY.get(req.requested_role),
                admin_note     = body.admin_note,
            )
        except Exception:
            pass

    db.commit()

    log_action(
        db,
        action  = f"UPGRADE_{body.status.upper()}",
        user_id = current_user.id,
        details = f"Request #{request_id} for user {req.user_email}"
    )

    return {
        "message":    f"Request {body.status}",
        "request_id": request_id,
        "user_email": req.user_email,
        "new_role":   req.requested_role if body.status == "approved" else req.current_role,
    }
