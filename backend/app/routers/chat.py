"""Chat endpoints: visitor messages, admin replies, conversations."""

from __future__ import annotations

import html
import json
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select

from ..config import settings
from ..deps import DbSession, get_current_user, require_admin
from ..email import chat_notify_html, chat_reply_html, send_email
from ..models import ChatMessage, User
from ..schemas import (
    AdminReply,
    ChatMessagePublic,
    ChatSend,
    MessageResponse,
    TranslateRequest,
    TranslateResponse,
)
from ..ws_manager import manager

router = APIRouter(prefix="/chat", tags=["chat"])

_LANGUAGE_TAGS = {
    "en": "en-US",
    "es": "es-ES",
    "fr": "fr-FR",
    "de": "de-DE",
    "pt": "pt-BR",
    "ar": "ar-AR",
}
_TRANSLATION_CACHE: dict[tuple[str, str, str], str] = {}
_TRANSLATION_CACHE_LIMIT = 256


def to_public(m: ChatMessage) -> ChatMessagePublic:
    return ChatMessagePublic.model_validate(m)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _language_tag(value: str | None) -> str | None:
    if not value:
        return None
    base = value.strip().lower().replace("_", "-").split("-")[0]
    return _LANGUAGE_TAGS.get(base)


def _translate_text(message: str, source: str | None, target: str) -> tuple[str, str]:
    source_tag = _language_tag(source)
    target_tag = _language_tag(target)
    if not source_tag or not target_tag or source_tag == target_tag:
        return message, "fallback"

    key = (message, source_tag, target_tag)
    cached = _TRANSLATION_CACHE.get(key)
    if cached is not None:
        return cached, "mymemory"

    query = urllib.parse.urlencode({"q": message, "langpair": f"{source_tag}|{target_tag}"})
    try:
        request = urllib.request.Request(
            f"https://api.mymemory.translated.net/get?{query}",
            headers={"User-Agent": "stock-navigators-api/0.1"},
        )
        with urllib.request.urlopen(request, timeout=6) as response:
            payload = json.load(response)
        if str(payload.get("responseStatus")) != "200":
            return message, "fallback"
        translated = str((payload.get("responseData") or {}).get("translatedText") or "")
        if not translated or "MYMEMORY WARNING" in translated.upper() or "INVALID LANGUAGE PAIR" in translated.upper():
            return message, "fallback"
        translated = html.unescape(translated)
    except Exception:  # noqa: BLE001
        return message, "fallback"

    if len(_TRANSLATION_CACHE) >= _TRANSLATION_CACHE_LIMIT:
        _TRANSLATION_CACHE.clear()
    _TRANSLATION_CACHE[key] = translated
    return translated, "mymemory"


@router.post("/translate", response_model=TranslateResponse)
def translate_message(body: TranslateRequest) -> TranslateResponse:
    translated, provider = _translate_text(body.message, body.source_language, body.target_language)
    return TranslateResponse(translated=translated, provider=provider)


@router.post("/messages", response_model=ChatMessagePublic, status_code=status.HTTP_201_CREATED)
async def send_client_message(body: ChatSend, db: DbSession) -> ChatMessagePublic:
    if not body.message.strip() and not body.image:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A message or image is required.")
    msg = ChatMessage(
        visitor_id=body.visitorId,
        visitor_name=body.visitorName,
        visitor_email=str(body.visitorEmail) if body.visitorEmail else None,
        sender="client",
        message=body.message.strip(),
        image=body.image or None,
        is_read=False,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)

    payload = to_public(msg)
    await manager.send_to_admins({"type": "new_message", "message": payload.model_dump(mode="json")})

    # Email the admin (port of /api/chat.ts).
    await send_email(
        settings.ADMIN_EMAIL,
        f"💬 New message from {body.visitorName or 'website visitor'}",
        chat_notify_html(body.visitorName, str(body.visitorEmail) if body.visitorEmail else None, body.message, None, _now_iso(), body.image),
    )
    return payload


@router.post("/identity", response_model=MessageResponse)
def update_identity(
    body: dict, db: DbSession
) -> MessageResponse:
    visitor_id = (body.get("visitorId") or "").strip()
    visitor_name = (body.get("visitorName") or "").strip() or None
    visitor_email = (body.get("visitorEmail") or "").strip() or None
    if not visitor_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="visitorId is required.")
    for m in db.scalars(select(ChatMessage).where(ChatMessage.visitor_id == visitor_id)):
        if visitor_name:
            m.visitor_name = visitor_name
        if visitor_email:
            m.visitor_email = visitor_email
    db.commit()
    return MessageResponse(ok=True, message="Identity updated.")


@router.get("/visitor/{visitor_id}", response_model=list[ChatMessagePublic])
def get_visitor_messages(visitor_id: str, db: DbSession) -> list[ChatMessagePublic]:
    rows = db.scalars(
        select(ChatMessage)
        .where(ChatMessage.visitor_id == visitor_id)
        .order_by(ChatMessage.created_at.asc())
    ).all()
    return [to_public(m) for m in rows]


@router.get("/admin/conversations", response_model=list[ChatMessagePublic])
def admin_conversations(_: Annotated[User, Depends(require_admin)], db: DbSession) -> list[ChatMessagePublic]:
    rows = db.scalars(
        select(ChatMessage).order_by(ChatMessage.created_at.asc())
    ).all()
    return [to_public(m) for m in rows]


@router.get("/admin/{visitor_id}/messages", response_model=list[ChatMessagePublic])
def admin_visitor_messages(
    visitor_id: str, _: Annotated[User, Depends(require_admin)], db: DbSession
) -> list[ChatMessagePublic]:
    rows = db.scalars(
        select(ChatMessage)
        .where(ChatMessage.visitor_id == visitor_id)
        .order_by(ChatMessage.created_at.asc())
    ).all()
    return [to_public(m) for m in rows]


@router.post("/admin/reply", response_model=ChatMessagePublic)
async def admin_reply(
    body: AdminReply, _: Annotated[User, Depends(require_admin)], db: DbSession
) -> ChatMessagePublic:
    if not body.message.strip() and not body.image:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A message or image is required.")
    msg = ChatMessage(
        visitor_id=body.visitorId,
        sender="admin",
        message=body.message.strip(),
        image=body.image or None,
        is_read=True,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)

    payload = to_public(msg)
    await manager.send_to_visitor(body.visitorId, {"type": "new_message", "message": payload.model_dump(mode="json")})
    if body.visitorEmail:
        await send_email(
            str(body.visitorEmail),
            f"💬 Reply from {settings.ADMIN_EMAIL}",
            chat_reply_html(body.message, payload.visitor_name, _now_iso()),
        )
    return payload


@router.post("/admin/{visitor_id}/read", response_model=MessageResponse)
def mark_read(
    visitor_id: str, _: Annotated[User, Depends(require_admin)], db: DbSession
) -> MessageResponse:
    rows = db.scalars(
        select(ChatMessage)
        .where(ChatMessage.visitor_id == visitor_id, ChatMessage.sender == "client", ChatMessage.is_read == False)  # noqa: E712
    ).all()
    for m in rows:
        m.is_read = True
    db.commit()
    return MessageResponse(ok=True, message="Marked read.")


@router.delete("/admin/messages/{message_id}", response_model=MessageResponse)
async def admin_delete_message(
    message_id: int, _: Annotated[User, Depends(require_admin)], db: DbSession
) -> MessageResponse:
    msg = db.get(ChatMessage, message_id)
    if not msg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message not found.")
    visitor_id = msg.visitor_id
    db.delete(msg)
    db.commit()
    await manager.send_to_visitor(visitor_id, {"type": "delete_message", "payload": {"id": str(message_id)}})
    await manager.send_to_admins({"type": "delete_message", "payload": {"id": str(message_id), "visitor_id": visitor_id}})
    return MessageResponse(ok=True, message="Message deleted.")


@router.delete("/messages/{message_id}", response_model=MessageResponse)
async def delete_client_message(
    message_id: int,
    visitor_id: str,
    db: DbSession,
) -> MessageResponse:
    msg = db.get(ChatMessage, message_id)
    if not msg or msg.visitor_id != visitor_id or msg.sender != "client":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message not found.")
    db.delete(msg)
    db.commit()
    await manager.send_to_admins({"type": "delete_message", "payload": {"id": str(message_id)}})
    await manager.send_to_visitor(visitor_id, {"type": "delete_message", "payload": {"id": str(message_id)}})
    return MessageResponse(ok=True, message="Message deleted.")


@router.get("/admin/stats", response_model=dict)
def admin_stats(_: Annotated[User, Depends(require_admin)], db: DbSession) -> dict:
    unread = db.scalar(
        select(func.count(ChatMessage.id)).where(
            ChatMessage.sender == "client", ChatMessage.is_read == False  # noqa: E712
        )
    )
    return {"unread": int(unread or 0)}