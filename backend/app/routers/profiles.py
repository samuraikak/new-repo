"""Profile endpoints: get/update the current user's name and plan."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from ..deps import DbSession, get_current_user
from ..models import User
from ..schemas import ProfileUpdateRequest, UserPublic

router = APIRouter(prefix="/profile", tags=["profile"])


def _public(user: User) -> UserPublic:
    return UserPublic.model_validate(user)


@router.get("", response_model=UserPublic)
def get_profile(user: Annotated[User, Depends(get_current_user)]) -> UserPublic:
    return _public(user)


@router.patch("", response_model=UserPublic)
def update_profile(
    body: ProfileUpdateRequest, user: Annotated[User, Depends(get_current_user)], db: DbSession
) -> UserPublic:
    if body.full_name is not None:
        if not body.full_name.strip():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Name cannot be empty.",
            )
        user.full_name = body.full_name.strip()
    if body.plan is not None:
        user.plan = body.plan
    if body.avatar is not None:
        # An empty value removes the photo.
        user.avatar = body.avatar.strip() or None
    db.commit()
    db.refresh(user)
    return _public(user)