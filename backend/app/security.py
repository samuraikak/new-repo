"""Password hashing and JWT helpers."""

from datetime import datetime, timedelta, timezone

import bcrypt
import jwt

from .config import settings


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def create_token(
    user_id: int,
    extra: dict | None = None,
    epoch: int | None = None,
    expires_minutes: int | None = None,
) -> str:
    minutes = expires_minutes if expires_minutes is not None else settings.JWT_EXPIRE_MINUTES
    payload: dict = {
        "sub": str(user_id),
        "iat": datetime.now(timezone.utc),
        "exp": datetime.now(timezone.utc) + timedelta(minutes=minutes),
        "purpose": "access",
    }
    if epoch is not None:
        payload["ep"] = epoch
    if extra:
        payload.update(extra)
    return jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def decode_token(token: str, expected_purpose: str | None = None) -> dict:
    payload = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
    if expected_purpose is not None and payload.get("purpose") != expected_purpose:
        raise jwt.InvalidTokenError("Invalid token purpose.")
    return payload


def create_confirm_token(user_id: int) -> str:
    return create_token(user_id, {"purpose": "email_confirm"})


def create_reset_token(user_id: int) -> str:
    """Short-lived token (30 min) that lets a user reset their password."""
    return create_token(user_id, {"purpose": "password_reset"}, expires_minutes=30)