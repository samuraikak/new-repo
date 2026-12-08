"""One-time, idempotent portfolio backfill for the ksyushaa account.

The production database is only reachable from inside Railway, so this runs
automatically on API startup. A marker transaction prevents it from running
more than once, even if the service restarts.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from sqlalchemy import select

from .database import SessionLocal, init_db
from .models import Transaction, User

logger = logging.getLogger("stocknav.backfill")

KSYUSHA_EMAIL = "ksyushaandyongkyu@gmail.com"
MARKER = "backfill:ksyusha:v1"


def _at(year: int, month: int, day: int) -> datetime:
    return datetime(year, month, day, 12, 0, tzinfo=timezone.utc)


def backfill_ksyusha() -> bool:
    """Set ksyushaa's portfolio to $25,600 with a backdated plan history."""
    init_db()
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == KSYUSHA_EMAIL))
        if not user:
            return False
        already = db.scalar(
            select(Transaction).where(
                Transaction.user_id == user.id,
                Transaction.narration == MARKER,
            )
        )
        if already:
            return False

        user.plan = "Growth"
        user.balance = 25600.0
        user.profit = 25100.0

        history = [
            ("Deposit", "Test Plan initial investment", 500.0, _at(2026, 5, 7)),
            ("Profit", "Test Plan returns", 2500.0, _at(2026, 6, 7)),
            ("Profit", "Starter Plan returns", 5000.0, _at(2026, 8, 7)),
            ("Profit", "Growth Plan returns", 17600.0, _at(2026, 11, 7)),
        ]
        for index, (kind, description, amount, created_at) in enumerate(history):
            db.add(
                Transaction(
                    user_id=user.id,
                    type=kind,
                    description=description,
                    amount=amount,
                    status="Completed",
                    method="Crypto" if kind == "Deposit" else None,
                    coin="USDT" if kind == "Deposit" else None,
                    network="TRC20" if kind == "Deposit" else None,
                    narration=MARKER if index == 0 else None,
                    created_at=created_at,
                )
            )

        db.commit()
        logger.info("[backfill] applied portfolio history for %s", KSYUSHA_EMAIL)
        return True


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    print("Backfilled." if backfill_ksyusha() else "Skipped (missing user or already applied).")
