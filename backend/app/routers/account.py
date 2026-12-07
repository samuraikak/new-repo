"""Account endpoints: read/sync balance, profit, plan and transaction history."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from ..activity import record_event
from ..deps import DbSession, get_current_user, get_current_user_allow_frozen
from ..models import Transaction, User, utcnow
from ..pin import pin_status, set_pin, verify_pin
from ..routers.investments import settle_investments
from ..schemas import (
    AccountResponse,
    AccountSyncRequest,
    MessageResponse,
    PinVerifyResponse,
    TransactionPublic,
    WithdrawRequest,
    WithdrawalPinRequest,
    WithdrawalPinStatus,
)

router = APIRouter(prefix="/account", tags=["account"])


def _to_public(tx: Transaction) -> TransactionPublic:
    return TransactionPublic(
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
    )


@router.get("", response_model=AccountResponse)
def get_account(user: Annotated[User, Depends(get_current_user)], db: DbSession) -> AccountResponse:
    settle_investments(user, db)
    txs = user.transactions[:50]
    return AccountResponse(
        balance=user.balance,
        profit=user.profit,
        plan=user.plan,
        transactions=[_to_public(tx) for tx in txs],
    )


@router.post("/sync", response_model=MessageResponse)
def sync_account(
    body: AccountSyncRequest, user: Annotated[User, Depends(get_current_user)], db: DbSession
) -> MessageResponse:
    # Merge the client ledger instead of replacing it outright: rows the server
    # already knows about keep their server-side status (so admin approvals and
    # rejections survive the next client sync), while brand-new rows are added.
    by_id = {tx.id: tx for tx in user.transactions}

    def fingerprint(tx: Transaction) -> tuple:
        return (tx.type, tx.amount, tx.description, tx.created_at)

    by_fp = {fingerprint(tx): tx for tx in user.transactions}

    managed_ids: set[int] = set()
    now = datetime.now(timezone.utc)
    for item in body.transactions:
        match: Transaction | None = None
        if item.id is not None and item.id in by_id:
            match = by_id[item.id]
        elif item.created_at:
            match = by_fp.get((item.type, item.amount, item.description, item.created_at))

        if match is not None:
            # Keep the server status (Pending / Completed / Rejected) as-is so
            # admin review decisions are never clobbered by the client.
            match.type = item.type
            match.description = item.description
            match.amount = item.amount
            match.method = item.method
            match.coin = item.coin
            match.network = item.network
            match.address = item.address
            match.cash_recipient = item.cash_recipient
            match.cash_phone = item.cash_phone
            match.cash_address = item.cash_address
            match.cash_country = item.cash_country
            match.cash_note = item.cash_note
            match.narration = item.narration
            if item.created_at:
                match.created_at = item.created_at
            managed_ids.add(match.id)
        elif item.type == "Withdrawal":
            continue
        else:
            db.add(
                Transaction(
                    user_id=user.id,
                    type=item.type,
                    description=item.description,
                    amount=item.amount,
                    status=item.status,
                    method=item.method,
                    coin=item.coin,
                    network=item.network,
                    address=item.address,
                    cash_recipient=item.cash_recipient,
                    cash_phone=item.cash_phone,
                    cash_address=item.cash_address,
                    cash_country=item.cash_country,
                    cash_note=item.cash_note,
                    narration=item.narration,
                    created_at=item.created_at or now,
                )
            )
            if item.type == "Deposit":
                record_event(
                    db,
                    actor=user,
                    target=user,
                    action="deposit_submitted",
                    detail=f"Deposit of {item.amount:.2f} recorded.",
                    event_type="deposit_submitted",
                    title="Deposit submitted",
                    admin_message=f"{user.email} submitted a deposit of {item.amount:.2f}.",
                    related_user_id=user.id,
                )
    # Remove server rows the client no longer keeps.
    for tx_id in list(by_id):
        tx = by_id[tx_id]
        if tx_id not in managed_ids and tx.type != "Withdrawal":
            db.delete(tx)
    user.balance = body.balance
    user.profit = body.profit
    if body.plan:
        user.plan = body.plan
    db.commit()
    return MessageResponse(ok=True, message="Account synced.")


@router.get("/withdrawal-pin/status", response_model=WithdrawalPinStatus)
def withdrawal_pin_status(
    user: Annotated[User, Depends(get_current_user_allow_frozen)], db: DbSession
) -> WithdrawalPinStatus:
    return WithdrawalPinStatus(**pin_status(user))


@router.post("/withdrawal-pin", response_model=WithdrawalPinStatus)
def create_withdrawal_pin(
    body: WithdrawalPinRequest, user: Annotated[User, Depends(get_current_user_allow_frozen)], db: DbSession
) -> WithdrawalPinStatus:
    if user.is_frozen:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="ACCOUNT_FROZEN")
    return WithdrawalPinStatus(**set_pin(user, body.pin, db))


@router.post("/withdrawal-pin/verify", response_model=PinVerifyResponse)
def verify_withdrawal_pin(
    body: WithdrawalPinRequest, user: Annotated[User, Depends(get_current_user_allow_frozen)], db: DbSession
) -> PinVerifyResponse:
    if user.is_frozen:
        record_event(
            db,
            actor=user,
            target=user,
            action="withdrawal_blocked_frozen",
            detail="Withdrawal PIN verification blocked because account is frozen.",
            event_type="withdrawal_blocked_frozen",
            title="Frozen account withdrawal attempt",
            admin_message=f"{user.email} attempted withdrawal PIN verification while account is frozen.",
            related_user_id=user.id,
        )
        db.commit()
        raise HTTPException(status_code=status.HTTP_423_LOCKED, detail="ACCOUNT_FROZEN")
    result = verify_pin(user, body.pin, db)
    return PinVerifyResponse(ok=True, attempts_remaining=result["attempts_remaining"])


@router.post("/withdraw", response_model=TransactionPublic)
def withdraw(
    body: WithdrawRequest, user: Annotated[User, Depends(get_current_user_allow_frozen)], db: DbSession
) -> TransactionPublic:
    if user.is_frozen:
        record_event(
            db,
            actor=user,
            target=user,
            action="withdrawal_blocked_frozen",
            detail=f"Withdrawal of {body.amount:.2f} blocked because account is frozen.",
            event_type="withdrawal_blocked_frozen",
            title="Frozen account withdrawal attempt",
            admin_message=f"{user.email} attempted a {body.method} withdrawal of {body.amount:.2f} while account is frozen.",
            related_user_id=user.id,
        )
        db.commit()
        raise HTTPException(status_code=status.HTTP_423_LOCKED, detail="ACCOUNT_FROZEN")
    if body.method not in ("Crypto", "Cash Mailing"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Method must be Crypto or Cash Mailing.",
        )
    verify_pin(user, body.pin, db)
    if body.amount > (user.balance or 0.0):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Insufficient balance.")

    tx = Transaction(
        user_id=user.id,
        type="Withdrawal",
        description=body.description or "",
        amount=body.amount,
        status="Pending",
        method=body.method,
        coin=body.coin,
        network=body.network,
        address=body.address,
        cash_recipient=body.cash_recipient,
        cash_phone=body.cash_phone,
        cash_address=body.cash_address,
        cash_country=body.cash_country,
        cash_note=body.cash_note,
        narration=body.description or None,
        created_at=utcnow(),
    )
    db.add(tx)
    user.balance = round((user.balance or 0.0) - body.amount, 2)
    record_event(
        db,
        actor=user,
        target=user,
        action="withdrawal_submitted",
        detail=f"Withdrawal of {body.amount:.2f} submitted via {body.method}.",
        event_type="withdrawal_submitted",
        title="Withdrawal submitted",
        user_message=f"Your withdrawal of {body.amount:.2f} was submitted for review.",
        admin_message=f"{user.email} submitted a {body.method} withdrawal of {body.amount:.2f}.",
        related_user_id=user.id,
    )
    db.commit()
    db.refresh(tx)
    return _to_public(tx)