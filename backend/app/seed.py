"""Seed the database with demo users (mirrors src/data.ts demoAccounts).

Run standalone:  python -m app.seed
Also invoked automatically on startup when the users table is empty.
"""

from __future__ import annotations

import logging

from sqlalchemy import func, select

from .config import settings
from .database import SessionLocal, init_db
from .models import User
from .security import hash_password

logger = logging.getLogger("stocknav.seed")

DEMO_ACCOUNTS: list[tuple[str, str, str, str]] = [
    ("Demo Trader", "demo@stocknavigators.app", "demo123", "Starter"),
    ("Alex Chen", "alex@example.com", "alex123", "Growth"),
    ("Maya Patel", "maya@example.com", "maya123", "Professional"),
    ("Jordan Lee", "jordan@example.com", "jordan123", "Elite"),
    ("Sam Rivera", "sam@example.com", "sam123", "Platinum"),
]


def seed_demo_users(force: bool = False) -> int:
    init_db()
    created = 0
    admin_email = settings.ADMIN_EMAIL.strip().lower()
    with SessionLocal() as db:
        if not force:
            total = db.scalar(select(func.count(User.id))) or 0
            if total > 0:
                logger.info("[seed] users table already has %d rows; skipping.", total)
                return 0

        for name, email, password, plan in DEMO_ACCOUNTS:
            mail = email.lower()
            existing = db.scalar(select(User).where(User.email == mail))
            if existing:
                continue
            db.add(
                User(
                    email=mail,
                    full_name=name,
                    password_hash=hash_password(password),
                    plan=plan,
                    is_confirmed=True,
                    is_admin=(mail == admin_email),
                    balance=25000.0 if mail == "demo@stocknavigators.app" else 0.0,
                    profit=1842.50 if mail == "demo@stocknavigators.app" else 0.0,
                )
            )
            created += 1

        if admin_email and admin_email != "you@example.com":
            admin = db.scalar(select(User).where(User.email == admin_email))
            if admin:
                admin.is_admin = True

        db.commit()
        logger.info("[seed] created %d demo users.", created)
    return created


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    n = seed_demo_users(force="--force" in __import__("sys").argv)
    print(f"Seeded {n} demo users.")