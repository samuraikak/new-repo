"""FastAPI dependencies (auth extraction)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, WebSocket, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .database import get_db
from .models import User
from .security import decode_token
from .config import settings

bearer = HTTPBearer(auto_error=False)

DbSession = Annotated[Session, Depends(get_db)]


def _decode(token: str, expected_purpose: str) -> int:
    try:
        payload = decode_token(token, expected_purpose)
    except jwt.PyJWTError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token.") from exc
    try:
        return int(payload["sub"])
    except (KeyError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload.") from exc


def _resolve_user(
    db: Session,
    creds: HTTPAuthorizationCredentials | None,
    *,
    allow_hold: bool,
    allow_frozen: bool = False,
) -> User:
    if not creds:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated.")
    try:
        payload = decode_token(creds.credentials, "access")
    except jwt.PyJWTError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token.") from exc

    try:
        user_id = int(payload["sub"])
    except (KeyError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload.") from exc

    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found.")

    # Revocation: admin "force logout" bumps token_epoch; older tokens are invalidated.
    token_epoch = payload.get("ep", 0)
    try:
        token_epoch = int(token_epoch)
    except (TypeError, ValueError):
        token_epoch = 0
    if token_epoch != (user.token_epoch or 0):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session revoked. Please sign in again.")

    if not allow_hold and user.is_on_hold:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account temporarily on hold. Please try again later.",
        )
    if not allow_frozen and user.is_frozen:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account frozen. Please contact support.",
        )
    return user


def get_current_user(
    db: DbSession,
    creds: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> User:
    return _resolve_user(db, creds, allow_hold=False)


def get_current_user_even_if_held(
    db: DbSession,
    creds: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> User:
    """Used by /auth/me so a held or frozen account can still display its status."""
    return _resolve_user(db, creds, allow_hold=True, allow_frozen=True)


def get_current_user_allow_frozen(
    db: DbSession,
    creds: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> User:
    """Used by withdrawal PIN endpoints so frozen accounts can get a clear PIN/frozen response."""
    return _resolve_user(db, creds, allow_hold=False, allow_frozen=True)


def require_admin(user: Annotated[User, Depends(get_current_user)]) -> User:
    owner = settings.ADMIN_EMAIL.strip().lower()
    if not user.is_admin or str(user.email).strip().lower() != owner:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required.")
    return user


def current_user_from_ws(websocket: WebSocket, db: Session) -> User | None:
    """Resolve the user from a WebSocket query/auth against the DB. Returns None if invalid."""
    token: str | None = None
    header = websocket.headers.get("authorization") or websocket.headers.get("Authorization")
    if header and header.lower().startswith("bearer "):
        token = header[7:].strip()
    if not token:
        token = websocket.query_params.get("token")
    if not token:
        return None
    try:
        user_id = _decode(token, "access")
    except HTTPException:
        return None
    user = db.get(User, user_id)
    if user and (user.token_epoch or 0) != 0:
        try:
            payload = decode_token(token, "access")
            if int(payload.get("ep", 0)) != (user.token_epoch or 0):
                return None
        except (jwt.PyJWTError, ValueError, TypeError):
            return None
    return user


def now_utc() -> datetime:
    return datetime.now(timezone.utc)