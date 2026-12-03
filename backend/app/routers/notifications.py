from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, or_, select

from ..deps import DbSession, get_current_user, require_admin
from ..models import AuditLog, Notification, User
from ..schemas import AuditLogList, NotificationList, NotificationPublic

router = APIRouter(tags=["notifications"])


def _can_see_admin(user: User) -> bool:
    return bool(user.is_admin)


@router.get("/notifications", response_model=NotificationList)
def list_notifications(
    user: Annotated[User, Depends(get_current_user)], db: DbSession
) -> NotificationList:
    conditions = [and_(Notification.audience == "user", Notification.user_id == user.id)]
    if _can_see_admin(user):
        conditions.append(Notification.audience == "admin")
    rows = db.scalars(
        select(Notification).where(or_(*conditions)).order_by(Notification.created_at.desc()).limit(200)
    ).all()
    return NotificationList(items=[NotificationPublic.model_validate(row) for row in rows])


@router.post("/notifications/{notification_id}/read", response_model=dict)
def mark_notification_read(
    notification_id: int,
    user: Annotated[User, Depends(get_current_user)],
    db: DbSession,
) -> dict:
    note = db.get(Notification, notification_id)
    if not note:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    allowed = (note.audience == "user" and note.user_id == user.id) or (
        note.audience == "admin" and _can_see_admin(user)
    )
    if not allowed:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    note.is_read = True
    db.commit()
    return {"ok": True}


@router.get("/admin/notifications", response_model=NotificationList)
def admin_notifications(_: Annotated[User, Depends(require_admin)], db: DbSession) -> NotificationList:
    rows = db.scalars(
        select(Notification)
        .where(Notification.audience == "admin")
        .order_by(Notification.created_at.desc())
        .limit(200)
    ).all()
    return NotificationList(items=[NotificationPublic.model_validate(row) for row in rows])


@router.get("/admin/logs", response_model=AuditLogList)
def admin_logs(_: Annotated[User, Depends(require_admin)], db: DbSession) -> AuditLogList:
    rows = db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(200)).all()
    return AuditLogList(items=rows)
