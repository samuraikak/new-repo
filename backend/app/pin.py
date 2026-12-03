from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from .activity import record_event
from .models import User, ensure_utc, utcnow
from .security import hash_password, verify_password

MAX_PIN_ATTEMPTS = 2
FREEZE_REASON = "Too many failed withdrawal PIN attempts"


def pin_status(user: User) -> dict:
    locked = ensure_utc(user.pin_locked_until)
    return {
        "has_pin": bool(user.withdrawal_pin_hash),
        "attempts_remaining": max(0, MAX_PIN_ATTEMPTS - int(user.pin_attempts or 0)),
        "locked_until": locked.isoformat() if locked else None,
        "is_frozen": bool(user.is_frozen),
    }


def set_pin(user: User, pin: str, db: Session) -> dict:
    user.withdrawal_pin_hash = hash_password(pin)
    user.pin_attempts = 0
    user.pin_locked_until = None
    record_event(
        db,
        actor=user,
        target=user,
        action="withdrawal_pin_set",
        detail="Withdrawal PIN created or replaced.",
        event_type="withdrawal_pin_set",
        title="Withdrawal PIN updated",
        user_message="Your withdrawal PIN has been set.",
        admin_message=f"{user.email} set a withdrawal PIN.",
        related_user_id=user.id,
    )
    db.commit()
    return pin_status(user)


def verify_pin(user: User, pin: str, db: Session) -> dict:
    if not user.withdrawal_pin_hash:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Withdrawal PIN has not been set.",
        )

    if not verify_password(pin, user.withdrawal_pin_hash):
        attempts = int(user.pin_attempts or 0) + 1
        remaining = max(0, MAX_PIN_ATTEMPTS - attempts)
        if attempts >= MAX_PIN_ATTEMPTS:
            user.is_frozen = True
            user.frozen_at = utcnow()
            user.frozen_reason = FREEZE_REASON
            user.pin_attempts = 0
            user.pin_locked_until = None
            record_event(
                db,
                actor=user,
                target=user,
                action="account_frozen",
                detail=FREEZE_REASON,
                event_type="account_frozen",
                title="Account frozen",
                user_message="Your account was frozen after too many failed withdrawal PIN attempts. Contact customer care support to unfreeze it.",
                admin_message=f"{user.email} was frozen after too many failed withdrawal PIN attempts.",
                related_user_id=user.id,
            )
            db.commit()
            raise HTTPException(status_code=status.HTTP_423_LOCKED, detail="ACCOUNT_FROZEN")

        user.pin_attempts = attempts
        record_event(
            db,
            actor=user,
            target=user,
            action="withdrawal_pin_failed",
            detail=f"Failed withdrawal PIN attempt {attempts}; {remaining} attempt(s) remaining.",
            event_type="withdrawal_pin_failed",
            title="Withdrawal PIN failure",
            admin_message=f"{user.email} entered an incorrect withdrawal PIN; {remaining} attempt(s) remaining.",
            related_user_id=user.id,
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid withdrawal PIN. {remaining} attempt(s) remaining.",
        )

    if user.pin_attempts:
        user.pin_attempts = 0
        db.commit()
    return pin_status(user)
