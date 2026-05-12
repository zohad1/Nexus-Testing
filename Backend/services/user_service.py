from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from repositories import user_repo
from typing import Optional


def get_user_profile(db: Session, user_id: int) -> dict:
    """Get full user profile by ID."""
    user = user_repo.get_by_id(db, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    return {
        "id":         user.id,
        "email":      user.email,
        "full_name":  user.full_name,
        "role":       user.role,
        "is_active":  user.is_active,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


def get_all_users(
    db: Session,
    role: Optional[str] = None,
    is_active: Optional[bool] = None,
    page: int = 1,
    page_size: int = 20
) -> dict:
    """Get paginated list of all users."""
    offset = (page - 1) * page_size
    users  = user_repo.get_all(db, role, is_active, page_size, offset)
    total  = user_repo.count_all(db, role, is_active)

    return {
        "total":       total,
        "page":        page,
        "page_size":   page_size,
        "total_pages": (total + page_size - 1) // page_size,
        "users": [
            {
                "id":        u.id,
                "email":     u.email,
                "full_name": u.full_name,
                "role":      u.role,
                "is_active": u.is_active,
                "created_at": u.created_at.isoformat() if u.created_at else None,
            }
            for u in users
        ],
    }


def change_user_role(
    db: Session,
    user_id: int,
    new_role: str,
    requesting_admin_id: int
) -> dict:
    """Change a user role. Only admins can do this."""
    # Prevent admin from changing their own role
    if user_id == requesting_admin_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot change your own role"
        )

    allowed_roles = ["analyst", "trader", "portfolio_manager", "admin"]
    if new_role not in allowed_roles:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid role. Allowed: {', '.join(allowed_roles)}"
        )

    user = user_repo.update_role(db, user_id, new_role)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    return {"message": f"Role updated to {new_role}", "user_id": user_id}


def toggle_user_status(
    db: Session,
    user_id: int,
    requesting_admin_id: int
) -> dict:
    """Enable or disable a user account."""
    if user_id == requesting_admin_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot disable your own account"
        )

    user = user_repo.toggle_active(db, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )

    action = "enabled" if user.is_active else "disabled"
    return {"message": f"Account {action}", "user_id": user_id, "is_active": user.is_active}
