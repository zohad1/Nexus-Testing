"""
Script to create the initial admin user for NEXUS.

Usage:
    python scripts/create_admin.py

Run from the Backend/ directory.
"""
import sys
import os

# Add parent directory to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database import SessionLocal
from models.user import User
from security import hash_password


def create_admin():
    db = SessionLocal()

    try:
        existing = db.query(User).filter(User.role == "admin").first()
        if existing:
            print(f"Admin user already exists: {existing.email}")
            print("Delete the existing admin first if you want to create a new one.")
            return

        email = os.getenv("ADMIN_EMAIL", "admin@nexus.app")
        password = os.getenv("ADMIN_PASSWORD", "Admin@2026Nexus")
        name = os.getenv("ADMIN_NAME", "NEXUS Administrator")

        print(f"Creating admin user: {email}")

        admin = User(
            email=email,
            password_hash=hash_password(password),
            full_name=name,
            role="admin",
            is_active=True,
        )

        db.add(admin)
        db.commit()
        db.refresh(admin)

        print("Admin user created successfully!")
        print(f"  ID:       {admin.id}")
        print(f"  Email:    {admin.email}")
        print(f"  Name:     {admin.full_name}")
        print(f"  Role:     {admin.role}")
        print(f"  Password: {password}")
        print()
        print("IMPORTANT: Change the password after first login.")
        print("You can now log in at the admin panel.")

    except Exception as e:
        print(f"Error creating admin: {e}")
        db.rollback()
    finally:
        db.close()


def create_demo_user():
    """Create a demo analyst user for testing."""
    db = SessionLocal()

    try:
        existing = db.query(User).filter(
            User.email == "demo@nexus.app"
        ).first()

        if existing:
            print(f"Demo user already exists: {existing.email}")
            return

        demo = User(
            email="demo@nexus.app",
            password_hash=hash_password("Demo@2026"),
            full_name="Demo Analyst",
            role="analyst",
            is_active=True,
        )
        db.add(demo)
        db.commit()

        print("Demo user created: demo@nexus.app / Demo@2026")

    except Exception as e:
        print(f"Error: {e}")
        db.rollback()
    finally:
        db.close()


if __name__ == "__main__":
    print("=" * 50)
    print("NEXUS — User Setup Script")
    print("=" * 50)
    create_admin()
    print()
    create_demo_user()
    print()
    print("Setup complete.")
