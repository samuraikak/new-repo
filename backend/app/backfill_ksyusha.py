"""One-time, idempotent portfolio backfill for the ksyushaa account.

The production database is only reachable from inside Railway, so this runs
automatically on API startup. Marker rows prevent it from running more than
once, even if the service restarts.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from sqlalchemy import delete, or_, select

from .database import SessionLocal, init_db
from .models import AuditLog, Investment, Transaction, User

logger = logging.getLogger("stocknav.backfill")

KSYUSHA_EMAIL = "ksyushaandyongkyu@gmail.com"
MARKER = "backfill:ksyusha:v1"
CLEANUP_MARKER = "backfill:ksyusha:cleanup:v1"

HISTORY = [
    ("Deposit", "Test Plan initial investment", 500.0, datetime(2026, 5, 7, 12, 0, tzinfo=timezone.utc)),
    ("Profit", "Test Plan returns", 2500.0, datetime(2026, 6, 7, 12, 0, tzinfo=timezone.utc)),
    ("Profit", "Starter Plan returns", 5000.0, datetime(2026, 8, 7, 12, 0, tzinfo=timezone.utc)),
    ("Profit", "Growth Plan returns", 17600.0, datetime(2026, 11, 7, 12, 0, tzinfo=timezone.utc)),
]
HISTORY_DESCRIPTIONS = [row[1] for row in HISTORY]


def _cleanup_user_side_rows(db, user: User) -> bool:
    already = db.scalar(
        select(AuditLog).where(
            AuditLog.action == CLEANUP_MARKER,
            AuditLog.target_user_id == user.id,
        )
    )
    if already:
        return False

    keep = or_(
        Transaction.narration == MARKER,
        Transaction.description.in_(HISTORY_DESCRIPTIONS),
    )
    keep_ids = select(Transaction.id).where(Transaction.user_id == user.id, keep)
    db.execute(
        delete(Transaction).where(
            Transaction.user_id == user.id,
            Transaction.id.notin_(keep_ids),
        )
    )
    db.execute(delete(Investment).where(Investment.user_id == user.id))
    db.add(
        AuditLog(
            action=CLEANUP_MARKER,
            target_user_id=user.id,
            target_email=user.email,
            detail="Removed user-side test transactions and investments; kept backdated portfolio history.",
        )
    )
    return True


def backfill_ksyusha() -> bool:
    """Set ksyushaa's portfolio to $25,600 with a backdated plan history."""
    init_db()
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == KSYUSHA_EMAIL))
        if not user:
            return False

        changed = False
        already = db.scalar(
            select(Transaction).where(
                Transaction.user_id == user.id,
                Transaction.narration == MARKER,
            )
        )
        if not already:
            user.plan = "Growth"
            user.balance = 25600.0
            user.profit = 25100.0

            for index, (kind, description, amount, created_at) in enumerate(HISTORY):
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
            changed = True

        if _cleanup_user_side_rows(db, user):
            user.balance = 25600.0
            user.profit = 25100.0
            user.plan = "Growth"
            changed = True

        db.commit()
        if changed:
            logger.info("[backfill] applied portfolio history for %s", KSYUSHA_EMAIL)
        return changed


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    print("Backfilled." if backfill_ksyusha() else "Skipped (missing user or already applied).")
