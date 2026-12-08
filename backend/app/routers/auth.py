"""Auth endpoints: register, confirm-email, login, me."""

from __future__ import annotations

import logging
import secrets
from typing import Annotated

import httpx
import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select

from ..activity import record_event
from ..config import settings
from ..deps import DbSession, get_current_user, get_current_user_even_if_held
from ..email import auth_event_html, confirm_email_html, reset_password_html, send_email
from ..models import User
from ..schemas import (
    AdminLoginRequest,
    AuthResponse,
    ChangePasswordRequest,
    ConfirmRequest,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    ResetPasswordRequest,
    SupabaseResetPasswordRequest,
    UserPublic,
)
from ..security import (
    create_confirm_token,
    create_reset_token,
    create_token,
    decode_token,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])

logger = logging.getLogger("stocknav.auth")


def public_user(user: User) -> UserPublic:
    return UserPublic.model_validate(user)


def require_confirmation_support() -> bool:
    # When no email API is configured we can't deliver confirm links,
    # so treat signups as already confirmed (dev/demo friendly).
    return bool(settings.RESEND_API_KEY)


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def register(body: RegisterRequest, db: DbSession) -> AuthResponse:
    email = str(body.email).strip().lower()
    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with that email already exists.")

    user = User(
        email=email,
        full_name=body.name.strip(),
        password_hash=hash_password(body.password),
        plan="Starter",
        is_confirmed=not require_confirmation_support(),
        is_admin=(email == settings.ADMIN_EMAIL.strip().lower()),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # In-app notification so the admin sees new signups in the console.
    record_event(
        db,
        actor=user,
        target=user,
        action="user_signup",
        detail=f"New account created for {email}.",
        event_type="user_signup",
        title="New signup",
        admin_message=f"New signup: {user.full_name or email} ({email}).",
        related_user_id=user.id,
    )
    db.commit()

    token = create_confirm_token(user.id)
    confirm_url = f"{settings.FRONTEND_URL}/confirm-email?token={token}"
    sent = await send_email(
        str(user.email),
        "Confirm your Stock Navigators account",
        confirm_email_html(confirm_url),
    )
    if not sent:
        logger.info("[auth] confirm link for %s: %s", email, confirm_url)

    # Notify admin of the new signup (best-effort, never blocks the response).
    await send_email(
        settings.ADMIN_EMAIL,
        f"🆕 New signup: {body.name}",
        auth_event_html("signup", email, body.name, user.plan, None),
    )

    return AuthResponse(token=create_token(user.id, epoch=user.token_epoch), user=public_user(user))


@router.post("/admin-login", response_model=AuthResponse)
def admin_login(body: AdminLoginRequest, db: DbSession) -> AuthResponse:
    """Admin console sign-in. Verifies a separate admin PIN (not the member password),
    then authenticates as the platform owner (ADMIN_EMAIL)."""
    expected = (settings.ADMIN_PIN or "").strip()
    if not expected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Admin PIN is not configured on the server.",
        )
    if not secrets.compare_digest(body.pin, expected):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid admin PIN.")

    email = settings.ADMIN_EMAIL.strip().lower()
    if not email or email == "you@example.com":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="ADMIN_EMAIL is not configured on the server.",
        )

    user = db.scalar(select(User).where(User.email == email))
    if not user:
        user = User(
            email=email,
            full_name="Platform Owner",
            password_hash=hash_password(secrets.token_hex(32)),
            plan=None,
            is_admin=True,
            is_confirmed=True,
            balance=0.0,
            profit=0.0,
        )
        db.add(user)
    else:
        user.is_admin = True
        user.is_confirmed = True
    db.commit()
    db.refresh(user)

    logger.info("[auth] admin console sign-in for %s", email)
    return AuthResponse(token=create_token(user.id, epoch=user.token_epoch), user=public_user(user))


@router.post("/confirm-email", response_model=MessageResponse)
def confirm_email(body: ConfirmRequest, db: DbSession) -> MessageResponse:
    try:
        payload = decode_token(body.token, "email_confirm")
        user_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired confirmation token.") from exc

    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    user.is_confirmed = True
    db.commit()
    return MessageResponse(ok=True, message="Email confirmed. You can now log in.")


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
async def forgot_password(body: ForgotPasswordRequest, db: DbSession) -> ForgotPasswordResponse:
    """Issue a password reset token.

    Always returns a generic success to avoid revealing whether an email is
    registered. When DEV_MODE is enabled and no email API is configured, the
    reset link is returned in the response so development/testing can proceed.
    """
    email = str(body.email).strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if not user:
        return ForgotPasswordResponse(
            ok=True,
            message="If that email is registered, a password reset link has been sent.",
        )

    token = create_reset_token(user.id)
    reset_url = f"{settings.FRONTEND_URL}/reset-password?token={token}"
    sent = await send_email(
        str(user.email),
        "Reset your Stock Navigators password",
        reset_password_html(reset_url),
    )
    if not sent and settings.DEV_MODE:
        logger.info("[auth] password reset link for %s: %s", email, reset_url)
        return ForgotPasswordResponse(
            ok=True,
            message="A reset link was generated but email is not configured on this server. Use the link below to reset your password.",
            reset_url=reset_url,
            dev=True,
        )
    return ForgotPasswordResponse(
        ok=True,
        message="If that email is registered, a password reset link has been sent.",
    )


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(body: ResetPasswordRequest, db: DbSession) -> MessageResponse:
    try:
        payload = decode_token(body.token, "password_reset")
        user_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token.") from exc

    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found.")
    user.password_hash = hash_password(body.new_password)
    db.commit()
    return MessageResponse(ok=True, message="Password updated. You can now sign in.")


@router.post("/reset-password-supabase", response_model=MessageResponse)
async def reset_password_supabase(
    body: SupabaseResetPasswordRequest,
    db: DbSession,
) -> MessageResponse:
    """Finish a Supabase recovery flow and sync the new password to this app.

    The recovery link creates a short-lived Supabase session. We verify that
    access token with Supabase, then update the matching local account so the
    normal Stock Navigators login accepts the new password.
    """
    supabase_url = settings.supabase_url
    supabase_key = settings.supabase_anon_key
    if not supabase_url or not supabase_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase password recovery is not configured on this server.",
        )

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                f"{supabase_url}/auth/v1/user",
                headers={
                    "apikey": supabase_key,
                    "Authorization": f"Bearer {body.access_token}",
                },
            )
    except httpx.HTTPError as exc:
        logger.warning("[auth] could not verify Supabase recovery token: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not verify the Supabase recovery session. Please try again.",
        ) from exc

    if response.status_code != status.HTTP_200_OK:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="This recovery link is invalid or has expired. Request a new one.",
        )

    try:
        payload = response.json()
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Supabase returned an invalid recovery response.",
        ) from exc

    email = str(payload.get("email") or "").strip().lower()
    if not email:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="This recovery link is invalid or has expired. Request a new one.",
        )

    user = db.scalar(select(User).where(User.email == email))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No Stock Navigators account matches that recovery email.",
        )

    user.password_hash = hash_password(body.new_password)
    db.commit()
    return MessageResponse(ok=True, message="Password updated. You can now sign in.")


@router.post("/login", response_model=AuthResponse)
async def login(body: LoginRequest, db: DbSession) -> AuthResponse:
    email = str(body.email).strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")

    if not user.is_confirmed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Please confirm your email address before logging in.",
        )

    token = create_token(user.id, epoch=user.token_epoch)
    await send_email(
        settings.ADMIN_EMAIL,
        f"🔐 Signed in: {user.full_name or email}",
        auth_event_html("login", email, user.full_name, user.plan, None),
    )
    return AuthResponse(token=token, user=public_user(user))


@router.get("/me", response_model=UserPublic)
def me(user: Annotated[User, Depends(get_current_user_even_if_held)]) -> UserPublic:
    return public_user(user)


@router.post("/change-password", response_model=MessageResponse)
def change_password(
    body: ChangePasswordRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: DbSession,
) -> MessageResponse:
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Current password is incorrect.",
        )
    user.password_hash = hash_password(body.new_password)
    db.commit()
    return MessageResponse(ok=True, message="Password updated successfully.")