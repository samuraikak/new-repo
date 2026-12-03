"""Notification endpoints (ports of the Vercel /api/* email routes).

- POST /notify/auth-event  -> api/auth-event.ts
- POST /notify/chat        -> api/chat.ts
- POST /notify/deposit     -> api/deposit.ts
- POST /notify/subscribe   -> api/subscribe.ts
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone

import httpx
from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from ..config import settings
from ..deps import DbSession
from ..email import auth_event_html, chat_notify_html, deposit_html, send_email
from ..models import NewsSubscriber
from ..schemas import AuthEventRequest, ChatNotifyRequest, DepositRequest, MessageResponse, SubscribeRequest

router = APIRouter(prefix="/notify", tags=["notify"])

logger = logging.getLogger("stocknav.notify")
RESEND_API = "https://api.resend.com/emails"
MAX_IMAGE_URI_LEN = int(4 * 1024 * 1024 * 1.4)  # matches old 4MB allowance (~5.6MB base64)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _email_ok(email: str) -> bool:
    import re

    return bool(re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email))


@router.post("/auth-event", response_model=MessageResponse)
async def auth_event(body: AuthEventRequest, db: DbSession) -> MessageResponse:
    if body.event not in ("signup", "login"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or missing event.")
    if not _email_ok(str(body.email)):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A valid email is required.")

    if not settings.RESEND_API_KEY:
        logger.info("[auth-event] RESEND_API_KEY missing - logged %s for %s", body.event, body.email)
        return MessageResponse(ok=True, message="Logged (dev mode). Add RESEND_API_KEY to send email notifications.")

    subject = f"🆕 New signup: {body.name or body.email}" if body.event == "signup" else f"🔐 Signed in: {body.name or body.email}"
    await send_email(settings.ADMIN_EMAIL, subject, auth_event_html(body.event, str(body.email), body.name, body.plan, body.timestamp or _now_iso()))
    return MessageResponse(ok=True, message="Notification sent.")


@router.post("/chat", response_model=MessageResponse)
async def notify_chat(body: ChatNotifyRequest, db: DbSession) -> MessageResponse:
    if not body.message.strip() and not body.image:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A message is required.")
    user = body.user or {}
    name = user.get("name") or body.guestName or "website visitor"
    email = user.get("email") or (str(body.guestEmail) if body.guestEmail else None)

    if not settings.RESEND_API_KEY:
        logger.info("[chat] RESEND_API_KEY missing - logged: %s", body.message)
        return MessageResponse(ok=True, message="Logged (dev mode). Add RESEND_API_KEY to send chat emails.")

    await send_email(
        settings.ADMIN_EMAIL,
        f"💬 New message from {name}",
        chat_notify_html(name, email, body.message, body.page, body.timestamp or _now_iso(), body.image),
    )
    return MessageResponse(ok=True, message="Message sent.")


@router.post("/deposit", response_model=MessageResponse)
async def notify_deposit(body: DepositRequest) -> MessageResponse:
    if not body.amount or body.amount <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A valid deposit amount is required.")
    if body.receiptDataUrl and len(body.receiptDataUrl) > MAX_IMAGE_URI_LEN:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Receipt image is too large.")

    user = body.user or {}
    name = user.get("name")
    email = user.get("email")

    if not settings.RESEND_API_KEY:
        logger.info("[deposit] RESEND_API_KEY missing - logged: %s", body.model_dump())
        return MessageResponse(ok=True, message="Logged (dev mode). Add RESEND_API_KEY to send deposit emails.")

    subject = f"💰 New {(body.coin or 'crypto').upper()} deposit: ${(body.amount or 0):,.0f}"
    await send_email(
        settings.ADMIN_EMAIL,
        subject,
        deposit_html(body.coin, body.network, body.amount, body.narration, name, email, body.timestamp or _now_iso(), body.receiptDataUrl),
    )
    return MessageResponse(ok=True, message="Deposit submitted and emailed for review.")


@router.post("/subscribe", response_model=MessageResponse)
async def subscribe(body: SubscribeRequest, db: DbSession) -> MessageResponse:
    email = str(body.email).strip().lower()
    if not _email_ok(email):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A valid email address is required.")

    # Persist locally regardless of provider availability.
    if not db.scalar(select(NewsSubscriber).where(NewsSubscriber.email == email)):
        db.add(NewsSubscriber(email=email))
        db.commit()

    provider_token = settings.RESEND_API_KEY
    if provider_token and settings.RESEND_AUDIENCE_ID:
        try:
            async with httpx.AsyncClient(timeout=20) as client:
                resp = await client.post(
                    f"https://api.resend.com/audiences/{settings.RESEND_AUDIENCE_ID}/contacts",
                    headers={"Authorization": f"Bearer {provider_token}", "Content-Type": "application/json"},
                    json={"email": email, "unsubscribed": False},
                )
            if resp.status_code >= 400:
                logger.warning("[subscribe] provider rejected %s: %s", email, resp.text)
        except Exception:  # noqa: BLE001
            logger.exception("[subscribe] provider call failed")

    logger.info("[subscribe] captured email: %s", email)
    return MessageResponse(ok=True, message="You’re subscribed. Check your inbox to confirm.")