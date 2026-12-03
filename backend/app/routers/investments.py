"""Investment endpoints: create, list and run live trades.

Investments run a fixed clock (plan ROI over plan duration in minutes).
The invested amount moves out of the available balance into "live trades";
unrealized P&L accrues linearly with time and is realized (credited back with
the ROI gain) automatically when the trade matures.
"""

from __future__ import annotations

import time as _time
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from ..deps import DbSession, get_current_user
from ..models import Investment, Transaction, User, ensure_utc
from ..plans import get_plan
from ..schemas import InvestmentCreate, InvestmentPublic

router = APIRouter(prefix="/investments", tags=["investments"])


def _progress_pct(inv: Investment) -> float:
    """0..100 progress of an active trade, 100 once complete."""
    if inv.status != "active" or inv.duration_minutes <= 0:
        return 100.0
    total = inv.duration_minutes * 60
    started = _as_epoch(inv)
    elapsed = max(0.0, min(total, _time.time() - started))
    return (elapsed / total) * 100.0


def _as_epoch(inv: Investment) -> float:
    """Absolute epoch of a stored (naive-UTC) created_at timestamp."""
    dt = ensure_utc(inv.created_at)
    assert dt is not None
    return dt.timestamp()


def _public(inv: Investment) -> InvestmentPublic:
    progress = _progress_pct(inv) / 100.0
    roi_gain = inv.amount * (inv.roi or 0.0) / 100.0
    if inv.status == "active":
        unrealized = roi_gain * progress
    elif inv.status == "completed":
        unrealized = roi_gain
    else:
        unrealized = 0.0
    current = inv.amount + unrealized
    return InvestmentPublic(
        id=inv.id,
        plan_key=inv.plan_key,
        plan_name=inv.plan_name,
        amount=inv.amount,
        status=inv.status,
        roi=inv.roi or 0.0,
        duration_minutes=inv.duration_minutes or 0,
        current_value=round(current, 2),
        unrealized_profit=round(unrealized, 2),
        progress_pct=round(_progress_pct(inv), 1),
        created_at=inv.created_at,
    )


def settle_investments(user: User, db: DbSession) -> None:
    """Credit matured active trades back to the balance + realized profit."""
    changed = False
    for inv in list(user.investments):
        if inv.status != "active":
            continue
        matured = inv.duration_minutes <= 0 or (
            _as_epoch(inv) + inv.duration_minutes * 60 <= _time.time()
        )
        if not matured:
            continue
        gain = round(inv.amount * (inv.roi or 0.0) / 100.0, 2)
        user.balance = round((user.balance or 0.0) + inv.amount + gain, 2)
        user.profit = round((user.profit or 0.0) + gain, 2)
        db.add(
            Transaction(
                user_id=user.id,
                type="Profit",
                description=f"{inv.plan_name} plan matured — principal + ROI returned.",
                amount=gain,
                status="Completed",
            )
        )
        inv.status = "completed"
        changed = True
    if changed:
        db.commit()


@router.get("", response_model=list[InvestmentPublic])
def list_investments(user: Annotated[User, Depends(get_current_user)], db: DbSession) -> list[InvestmentPublic]:
    settle_investments(user, db)
    rows = sorted(user.investments, key=lambda inv: inv.created_at, reverse=True)[:60]
    return [_public(inv) for inv in rows]


@router.post("", response_model=InvestmentPublic, status_code=status.HTTP_201_CREATED)
def create_investment(
    body: InvestmentCreate, user: Annotated[User, Depends(get_current_user)], db: DbSession
) -> InvestmentPublic:
    plan = get_plan(body.plan_key)
    if not plan:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unknown investment plan.")

    amount = round(body.amount, 2)
    if amount < float(plan.get("min_deposit", 0)):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Minimum investment for {plan['name']} is ${float(plan['min_deposit']):,.2f}.",
        )
    max_deposit = plan.get("max_deposit")
    if max_deposit is not None and amount > float(max_deposit):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Maximum investment for {plan['name']} is ${float(max_deposit):,.2f}.",
        )
    if amount > (user.balance or 0.0):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Insufficient balance for this investment.",
        )

    settle_investments(user, db)

    user.balance = round((user.balance or 0.0) - amount, 2)
    inv = Investment(
        user_id=user.id,
        plan_key=body.plan_key,
        plan_name=str(plan["name"]),
        amount=amount,
        roi=float(plan["roi"]),
        duration_minutes=int(plan["duration_minutes"]),
        status="active",
    )
    db.add(inv)
    db.add(
        Transaction(
            user_id=user.id,
            type="Investment",
            description=f"Allocated ${amount:,.2f} to the {plan['name']} plan (live trade).",
            amount=amount,
            status="Completed",
        )
    )
    user.plan = str(plan["name"])
    db.commit()
    db.refresh(inv)
    return _public(inv)