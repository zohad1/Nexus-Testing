from sqlalchemy.orm import Session
from sqlalchemy import desc
from models.user import User
from typing import Optional


def get_by_id(db: Session, user_id: int) -> Optional[User]:
    """Get user by ID."""
    return db.query(User).filter(User.id == user_id).first()


def get_by_email(db: Session, email: str) -> Optional[User]:
    """Get user by email address."""
    return db.query(User).filter(
        User.email == email.lower()
    ).first()


def get_all(
    db: Session,
    role: Optional[str] = None,
    is_active: Optional[bool] = None,
    limit: int = 20,
    offset: int = 0
) -> list:
    """Get all users with optional filters."""
    query = db.query(User)
    if role:
        query = query.filter(User.role == role)
    if is_active is not None:
        query = query.filter(User.is_active == is_active)
    return query.order_by(desc(User.created_at)).offset(offset).limit(limit).all()


def count_all(
    db: Session,
    role: Optional[str] = None,
    is_active: Optional[bool] = None
) -> int:
    """Count users with optional filters."""
    query = db.query(User)
    if role:
        query = query.filter(User.role == role)
    if is_active is not None:
        query = query.filter(User.is_active == is_active)
    return query.count()


def update_role(db: Session, user_id: int, new_role: str) -> Optional[User]:
    """Change a user's role."""
    user = get_by_id(db, user_id)
    if not user:
        return None
    user.role = new_role
    db.commit()
    db.refresh(user)
    return user


def toggle_active(db: Session, user_id: int) -> Optional[User]:
    """Enable or disable a user account."""
    user = get_by_id(db, user_id)
    if not user:
        return None
    user.is_active = not user.is_active
    db.commit()
    db.refresh(user)
    return user


def delete_user(db: Session, user_id: int) -> bool:
    """Delete a user account permanently."""
    user = get_by_id(db, user_id)
    if not user:
        return False
    db.delete(user)
    db.commit()
    return True
