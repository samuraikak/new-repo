from __future__ import annotations

from sqlalchemy.orm import Session

from .models import AuditLog, Notification, User


def add_notification(
    db: Session,
    *,
    user_id: int | None,
    audience: str,
    event_type: str,
    title: str,
    message: str,
    related_user_id: int | None = None,
) -> Notification:
    note = Notification(
        user_id=user_id,
        audience=audience,
        type=event_type,
        title=title,
        message=message,
        is_read=False,
        related_user_id=related_user_id,
    )
    db.add(note)
    return note


def add_audit_log(
    db: Session,
    *,
    actor: User | None,
    target: User | None,
    action: str,
    detail: str,
) -> AuditLog:
    log = AuditLog(
        actor_id=actor.id if actor else None,
        actor_email=actor.email if actor else None,
        target_user_id=target.id if target else None,
        target_email=target.email if target else None,
        action=action,
        detail=detail,
    )
    db.add(log)
    return log


def record_event(
    db: Session,
    *,
    actor: User | None,
    target: User | None,
    action: str,
    detail: str,
    event_type: str,
    title: str,
    user_message: str | None = None,
    admin_message: str | None = None,
    related_user_id: int | None = None,
) -> None:
    add_audit_log(db, actor=actor, target=target, action=action, detail=detail)
    if user_message:
        add_notification(
            db,
            user_id=target.id if target else None,
            audience="user",
            event_type=event_type,
            title=title,
            message=user_message,
            related_user_id=related_user_id,
        )
    if admin_message:
        add_notification(
            db,
            user_id=None,
            audience="admin",
            event_type=event_type,
            title=title,
            message=admin_message,
            related_user_id=related_user_id if related_user_id is not None else (target.id if target else None),
        )
