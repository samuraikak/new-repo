"""Admin console endpoints. All routes require the platform owner (ADMIN_EMAIL)."""

from __future__ import annotations

from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select

from ..activity import record_event
from ..config import settings
from ..deps import DbSession, now_utc, require_admin
from ..models import ChatMessage, Investment, NewsSubscriber, Transaction, User, utcnow
from ..schemas import (
    AdminActionRequest,
    AdminHoldRequest,
    AdminInvestmentPatch,
    AdminInvestmentPublic,
    AdminStats,
    AdminTransactionCreate,
    AdminTransactionPatch,
    AdminTransactionPublic,
    AdminUserPatch,
    MessageResponse,
    UserPublic,
)

router = APIRouter(prefix="/admin", tags=["admin"])

AdminUser = Annotated[User, Depends(require_admin)]


def _is_owner(user: User) -> bool:
    return str(user.email).strip().lower() == settings.ADMIN_EMAIL.strip().lower()


@router.get("/stats", response_model=AdminStats)
def admin_stats(_: AdminUser, db: DbSession) -> AdminStats:
    users = db.scalar(select(func.count(User.id)))
    confirmed = db.scalar(select(func.count(User.id)).where(User.is_confirmed == True))  # noqa: E712
    total_balance = db.scalar(select(func.coalesce(func.sum(User.balance), 0.0)))
    total_profit = db.scalar(select(func.coalesce(func.sum(User.profit), 0.0)))
    open_investments = db.scalar(select(func.count(Investment.id)).where(Investment.status == "active"))
    tx_count = db.scalar(select(func.count(Transaction.id)))
    pending_tx = db.scalar(select(func.count(Transaction.id)).where(Transaction.status == "Pending"))
    subscribers = db.scalar(select(func.count(NewsSubscriber.id)))
    unread = db.scalar(
        select(func.count(ChatMessage.id)).where(
            ChatMessage.sender == "client", ChatMessage.is_read == False  # noqa: E712
        )
    )
    return AdminStats(
        users=int(users or 0),
        confirmed=int(confirmed or 0),
        total_balance=float(total_balance or 0.0),
        total_profit=float(total_profit or 0.0),
        open_investments=int(open_investments or 0),
        pending_transactions=int(pending_tx or 0),
        transactions=int(tx_count or 0),
        subscribers=int(subscribers or 0),
        unread_messages=int(unread or 0),
    )


@router.get("/users", response_model=list[UserPublic])
def admin_users(
    _: AdminUser, db: DbSession, q: str | None = Query(default=None, max_length=120)
) -> list[UserPublic]:
    stmt = select(User).order_by(User.created_at.desc())
    if q and q.strip():
        needle = f"%{q.strip()}%"
        stmt = stmt.where(or_(User.email.ilike(needle), User.full_name.ilike(needle)))
    return [UserPublic.model_validate(u) for u in db.scalars(stmt).all()]


@router.patch("/users/{user_id}", response_model=UserPublic)
def admin_patch_user(
    user_id: int, body: AdminUserPatch, _: AdminUser, db: DbSession
) -> UserPublic:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if body.plan is not None:
        user.plan = body.plan or None
    if body.is_admin is not None:
        # Only the platform owner may be an admin.
        user.is_admin = bool(body.is_admin) and str(user.email).strip().lower() == settings.ADMIN_EMAIL.strip().lower()
    if body.is_confirmed is not None:
        user.is_confirmed = bool(body.is_confirmed)
    if body.balance is not None:
        user.balance = body.balance
    if body.profit is not None:
        user.profit = body.profit
    db.commit()
    db.refresh(user)
    return UserPublic.model_validate(user)


@router.post("/users/{user_id}/transactions", response_model=AdminTransactionPublic)
def admin_add_transaction(
    user_id: int, body: AdminTransactionCreate, _: AdminUser, db: DbSession
) -> AdminTransactionPublic:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    tx = Transaction(
        user_id=user.id,
        type=body.type,
        description=body.description,
        amount=body.amount,
        status=body.status,
        method=body.method,
        coin=body.coin,
        network=body.network,
        address=body.address,
        cash_recipient=body.cash_recipient,
        cash_phone=body.cash_phone,
        cash_address=body.cash_address,
        cash_country=body.cash_country,
        cash_note=body.cash_note,
        narration=body.narration,
    )
    db.add(tx)

    # Keep the ledger in sync with the balance when the row is completed.
    if body.status == "Completed":
        if body.type == "Deposit":
            user.balance = (user.balance or 0.0) + body.amount
        elif body.type == "Withdrawal":
            user.balance = max(0.0, (user.balance or 0.0) - body.amount)
        elif body.type == "Profit":
            user.profit = (user.profit or 0.0) + body.amount

    db.commit()
    db.refresh(tx)
    return AdminTransactionPublic(
        id=tx.id,
        type=tx.type,
        description=tx.description,
        amount=tx.amount,
        status=tx.status,
        method=tx.method,
        coin=tx.coin,
        network=tx.network,
        address=tx.address,
        cash_recipient=tx.cash_recipient,
        cash_phone=tx.cash_phone,
        cash_address=tx.cash_address,
        cash_country=tx.cash_country,
        cash_note=tx.cash_note,
        narration=tx.narration,
        created_at=tx.created_at,
        user_email=user.email,
        user_name=user.full_name,
    )


@router.get("/investments", response_model=list[AdminInvestmentPublic])
def admin_investments(_: AdminUser, db: DbSession) -> list[AdminInvestmentPublic]:
    rows = db.execute(
        select(Investment, User).join(User, Investment.user_id == User.id).order_by(Investment.created_at.desc()).limit(200)
    ).all()
    return [_admin_investment(inv, user) for inv, user in rows]


def _admin_investment(inv: Investment, user: User) -> AdminInvestmentPublic:
    return AdminInvestmentPublic(
        id=inv.id,
        plan_key=inv.plan_key,
        plan_name=inv.plan_name,
        amount=inv.amount,
        status=inv.status,
        roi=inv.roi or 0.0,
        duration_minutes=inv.duration_minutes or 0,
        current_value=round(inv.amount * (1 + (inv.roi or 0.0) / 100.0), 2),
        unrealized_profit=round(inv.amount * (inv.roi or 0.0) / 100.0, 2),
        progress_pct=100.0,
        created_at=inv.created_at,
        user_email=user.email,
        user_name=user.full_name,
    )


@router.patch("/investments/{investment_id}", response_model=AdminInvestmentPublic)
def admin_patch_investment(
    investment_id: int, body: AdminInvestmentPatch, _: AdminUser, db: DbSession
) -> AdminInvestmentPublic:
    inv = db.get(Investment, investment_id)
    if not inv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Investment not found.")
    allowed = {"active", "completed", "cancelled"}
    if body.status is not None:
        if body.status not in allowed:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid investment status.")
        # Cancelling an active trade returns the principal to the available balance.
        if body.status == "cancelled" and inv.status == "active":
            inv.user.balance = round((inv.user.balance or 0.0) + inv.amount, 2)
        inv.status = body.status
    if body.amount is not None:
        if inv.status == "active":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Amount can only be edited on a completed/cancelled investment.",
            )
        inv.amount = round(body.amount, 2)
    db.commit()
    db.refresh(inv)
    return _admin_investment(inv, inv.user)


@router.post("/users/{user_id}/hold", response_model=UserPublic)
def admin_hold_user(
    user_id: int, body: AdminHoldRequest, _: AdminUser, db: DbSession
) -> UserPublic:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if _is_owner(user):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot put your own account on hold.")
    user.hold_until = now_utc() + timedelta(minutes=body.minutes)
    db.commit()
    db.refresh(user)
    return UserPublic.model_validate(user)


@router.post("/users/{user_id}/unhold", response_model=UserPublic)
def admin_unhold_user(user_id: int, _: AdminUser, db: DbSession) -> UserPublic:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    user.hold_until = None
    db.commit()
    db.refresh(user)
    return UserPublic.model_validate(user)


@router.post("/users/{user_id}/freeze", response_model=MessageResponse)
def admin_freeze_user(
    user_id: int, _: AdminUser, db: DbSession, body: AdminActionRequest | None = None
) -> MessageResponse:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if _is_owner(user):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot freeze your own account.")
    reason = ((body.reason if body else None) or "").strip() or "Frozen by administrator"
    user.is_frozen = True
    user.frozen_at = utcnow()
    user.frozen_reason = reason
    record_event(
        db,
        actor=_,
        target=user,
        action="account_frozen",
        detail=reason,
        event_type="account_frozen",
        title="Account frozen",
        user_message=f"Your account was frozen. Reason: {reason}",
        admin_message=f"{user.email} was frozen. Reason: {reason}",
        related_user_id=user.id,
    )
    db.commit()
    return MessageResponse(ok=True, message=f"{user.email} has been frozen.")


@router.post("/users/{user_id}/unfreeze", response_model=MessageResponse)
def admin_unfreeze_user(user_id: int, _: AdminUser, db: DbSession) -> MessageResponse:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if _is_owner(user):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot unfreeze your own account.")
    user.is_frozen = False
    user.frozen_at = None
    user.frozen_reason = None
    user.pin_attempts = 0
    user.pin_locked_until = None
    record_event(
        db,
        actor=_,
        target=user,
        action="account_unfrozen",
        detail="Account unfrozen by administrator.",
        event_type="account_unfrozen",
        title="Account unfrozen",
        user_message="Your account has been unfrozen.",
        admin_message=f"{user.email} was unfrozen.",
        related_user_id=user.id,
    )
    db.commit()
    return MessageResponse(ok=True, message=f"{user.email} has been unfrozen.")


@router.post("/users/{user_id}/ban", response_model=MessageResponse)
def admin_ban_user(
    user_id: int, _: AdminUser, db: DbSession, body: AdminActionRequest | None = None
) -> MessageResponse:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if _is_owner(user):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot ban your own account.")
    reason = ((body.reason if body else None) or "").strip() or "Banned by administrator"
    user.is_frozen = True
    user.frozen_at = utcnow()
    user.frozen_reason = reason
    user.token_epoch = (user.token_epoch or 0) + 1
    record_event(
        db,
        actor=_,
        target=user,
        action="user_banned",
        detail=reason,
        event_type="user_banned",
        title="Account banned",
        user_message=f"Your account was banned. Reason: {reason}",
        admin_message=f"{user.email} was banned. Reason: {reason}",
        related_user_id=user.id,
    )
    db.commit()
    return MessageResponse(ok=True, message=f"{user.email} has been banned.")


@router.post("/users/{user_id}/reset-pin", response_model=MessageResponse)
def admin_reset_withdrawal_pin(user_id: int, _: AdminUser, db: DbSession) -> MessageResponse:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if _is_owner(user):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot reset your own withdrawal PIN.")
    user.withdrawal_pin_hash = None
    user.pin_attempts = 0
    user.pin_locked_until = None
    record_event(
        db,
        actor=_,
        target=user,
        action="withdrawal_pin_reset",
        detail="Withdrawal PIN reset by administrator.",
        event_type="withdrawal_pin_reset",
        title="Withdrawal PIN reset",
        user_message="Your withdrawal PIN was reset by an administrator. Please set a new one.",
        admin_message=f"{user.email}'s withdrawal PIN was reset.",
        related_user_id=user.id,
    )
    db.commit()
    return MessageResponse(ok=True, message=f"Withdrawal PIN reset for {user.email}.")


@router.post("/users/{user_id}/logout", response_model=MessageResponse)
def admin_logout_user(user_id: int, _: AdminUser, db: DbSession) -> MessageResponse:
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if _is_owner(user):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot log out your own account.")
    user.token_epoch = (user.token_epoch or 0) + 1
    db.commit()
    return MessageResponse(ok=True, message=f"All sessions for {user.email} are now logged out.")


@router.get("/transactions", response_model=list[AdminTransactionPublic])
def admin_transactions(_: AdminUser, db: DbSession) -> list[AdminTransactionPublic]:
    rows = db.execute(
        select(Transaction, User).join(User, Transaction.user_id == User.id).order_by(Transaction.created_at.desc()).limit(200)
    ).all()
    return [
        AdminTransactionPublic(
            id=tx.id,
            type=tx.type,
            description=tx.description,
            amount=tx.amount,
            status=tx.status,
            method=tx.method,
            coin=tx.coin,
            network=tx.network,
            address=tx.address,
            cash_recipient=tx.cash_recipient,
            cash_phone=tx.cash_phone,
            cash_address=tx.cash_address,
            cash_country=tx.cash_country,
            cash_note=tx.cash_note,
            narration=tx.narration,
            created_at=tx.created_at,
            user_email=user.email,
            user_name=user.full_name,
        )
        for tx, user in rows
    ]


@router.patch("/transactions/{tx_id}", response_model=AdminTransactionPublic)
def admin_patch_transaction(
    tx_id: int, body: AdminTransactionPatch, _: AdminUser, db: DbSession
) -> AdminTransactionPublic:
    tx = db.get(Transaction, tx_id)
    if not tx:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found.")
    allowed = {"Completed", "Rejected"}
    if body.status not in allowed:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid status.")
    # The client deducts a withdrawal from the balance the moment it is
    # requested, so approving simply confirms it; rejecting refunds the amount.
    if tx.status == "Pending" and tx.type == "Withdrawal":
        user = db.get(User, tx.user_id)
        if user and body.status == "Rejected":
            user.balance = round((user.balance or 0.0) + tx.amount, 2)
    tx.status = body.status
    db.commit()
    db.refresh(tx)
    user = db.get(User, tx.user_id)
    return AdminTransactionPublic(
        id=tx.id,
        type=tx.type,
        description=tx.description,
        amount=tx.amount,
        status=tx.status,
        method=tx.method,
        coin=tx.coin,
        network=tx.network,
        address=tx.address,
        cash_recipient=tx.cash_recipient,
        cash_phone=tx.cash_phone,
        cash_address=tx.cash_address,
        cash_country=tx.cash_country,
        cash_note=tx.cash_note,
        narration=tx.narration,
        created_at=tx.created_at,
        user_email=user.email if user else "",
        user_name=user.full_name if user else None,
    )


@router.get("/subscribers", response_model=list[dict])
def admin_subscribers(_: AdminUser, db: DbSession) -> list[dict]:
    rows = db.scalars(select(NewsSubscriber).order_by(NewsSubscriber.created_at.desc()).limit(500)).all()
    return [
        {"id": s.id, "email": s.email, "created_at": s.created_at.isoformat()}
        for s in rows
    ]