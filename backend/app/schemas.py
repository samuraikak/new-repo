"""Pydantic schemas for request/response bodies."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_serializer

from .models import ensure_utc


def _iso_utc(value: datetime | None) -> str | None:
    dt = ensure_utc(value)
    return dt.isoformat() if dt else None


# ---------- Auth ----------

class RegisterRequest(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=6, max_length=128)


class AdminLoginRequest(BaseModel):
    """Admin console login. Uses a separate PIN, not the member password."""

    pin: str = Field(min_length=1, max_length=256)


class ConfirmRequest(BaseModel):
    token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ForgotPasswordResponse(BaseModel):
    ok: bool = True
    message: str = ""
    # Shown only in dev when no email API is configured (reset delivered inline).
    reset_url: str | None = None
    dev: bool = False


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=6, max_length=128)


class SupabaseResetPasswordRequest(BaseModel):
    access_token: str = Field(min_length=1)
    new_password: str = Field(min_length=6, max_length=128)


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str | None = None
    plan: str | None = None
    is_admin: bool = False
    is_confirmed: bool = False
    balance: float = 0.0
    profit: float = 0.0
    is_on_hold: bool = False
    hold_until: datetime | None = None
    is_frozen: bool = False
    frozen_reason: str | None = None
    avatar: str | None = None
    created_at: datetime

    @field_serializer("created_at", "hold_until")
    def _ser_dts(self, value: datetime | None) -> str | None:
        return _iso_utc(value)


class AuthResponse(BaseModel):
    token: str
    user: UserPublic


class MessageResponse(BaseModel):
    ok: bool = True
    message: str = ""


# ---------- Profile / account ----------

class ProfileUpdateRequest(BaseModel):
    full_name: str | None = None
    plan: str | None = None
    # Data URL of a client-resized profile photo. An empty string clears it.
    avatar: str | None = Field(default=None, max_length=2_000_000)


class BalanceSyncRequest(BaseModel):
    balance: float = Field(ge=0)
    profit: float | None = Field(default=None, ge=0)


class TransactionIn(BaseModel):
    id: int | None = None
    type: str  # 'Deposit' | 'Withdrawal' | 'Profit'
    description: str = ""
    amount: float = Field(ge=0)
    status: str = "Completed"
    method: str | None = Field(default=None, max_length=32)
    coin: str | None = None
    network: str | None = None
    address: str | None = None
    cash_recipient: str | None = Field(default=None, max_length=255)
    cash_phone: str | None = Field(default=None, max_length=64)
    cash_address: str | None = Field(default=None, max_length=5000)
    cash_country: str | None = Field(default=None, max_length=64)
    cash_note: str | None = Field(default=None, max_length=255)
    narration: str | None = None
    created_at: datetime | None = None


class TransactionPublic(TransactionIn):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


class AccountSyncRequest(BaseModel):
    balance: float = Field(ge=0, default=0)
    profit: float = Field(ge=0, default=0)
    plan: str | None = None
    transactions: list[TransactionIn] = []


class AccountResponse(BaseModel):
    balance: float
    profit: float
    plan: str | None = None
    transactions: list[TransactionPublic] = []


class WithdrawalPinRequest(BaseModel):
    pin: str = Field(pattern=r"^[0-9]{4}$")


class WithdrawalPinStatus(BaseModel):
    has_pin: bool
    attempts_remaining: int
    locked_until: str | None = None
    is_frozen: bool = False


class PinVerifyResponse(BaseModel):
    ok: bool = True
    attempts_remaining: int


class WithdrawRequest(BaseModel):
    amount: float = Field(gt=0)
    pin: str = Field(pattern=r"^[0-9]{4}$")
    method: str = Field(min_length=1, max_length=32)
    coin: str | None = None
    network: str | None = None
    address: str | None = None
    cash_recipient: str | None = None
    cash_phone: str | None = None
    cash_address: str | None = None
    cash_country: str | None = None
    cash_note: str | None = None
    description: str | None = None


# ---------- Investments ----------

class InvestmentCreate(BaseModel):
    plan_key: str
    plan_name: str
    amount: float = Field(gt=0)


class InvestmentPublic(BaseModel):
    id: int
    plan_key: str
    plan_name: str
    amount: float
    status: str
    roi: float = 0.0
    duration_minutes: int = 0
    current_value: float = 0.0
    unrealized_profit: float = 0.0
    progress_pct: float = 0.0
    created_at: datetime

    @field_serializer("created_at")
    def _ser_created(self, value: datetime) -> str:
        return _iso_utc(value) or ""


# ---------- Chat ----------

class ChatSend(BaseModel):
    visitorId: str = Field(min_length=1, max_length=128)
    visitorName: str | None = None
    visitorEmail: EmailStr | None = None
    message: str = Field(default="", max_length=20000)
    image: str | None = Field(default=None, max_length=6_000_000)


class AdminReply(BaseModel):
    visitorId: str = Field(min_length=1, max_length=128)
    visitorEmail: EmailStr | None = None
    message: str = Field(default="", max_length=20000)
    image: str | None = Field(default=None, max_length=6_000_000)


class TranslateRequest(BaseModel):
    message: str = Field(min_length=1, max_length=20000)
    source_language: str | None = None
    target_language: str = Field(min_length=1, max_length=32)


class TranslateResponse(BaseModel):
    translated: str
    provider: str


class ChatMessagePublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    visitor_id: str
    visitor_name: str | None = None
    visitor_email: EmailStr | None = None
    sender: str
    message: str
    image: str | None = None
    is_read: bool
    created_at: datetime

    @field_serializer("created_at")
    def _ser_created(self, value: datetime) -> str:
        return _iso_utc(value) or ""


# ---------- Notifications ----------

class NotificationPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    audience: str
    type: str
    title: str
    message: str
    is_read: bool
    related_user_id: int | None = None
    created_at: datetime

    @field_serializer("created_at")
    def _ser_created(self, value: datetime) -> str:
        return _iso_utc(value) or ""


class NotificationList(BaseModel):
    items: list[NotificationPublic] = []


class AuditLogPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    action: str
    detail: str
    actor_email: str | None = None
    target_email: str | None = None
    created_at: datetime

    @field_serializer("created_at")
    def _ser_created(self, value: datetime) -> str:
        return _iso_utc(value) or ""


class AuditLogList(BaseModel):
    items: list[AuditLogPublic] = []


class AuthEventRequest(BaseModel):
    event: str  # 'signup' | 'login'
    email: EmailStr
    name: str | None = None
    plan: str | None = None
    timestamp: str | None = None


class ChatNotifyRequest(BaseModel):
    user: dict | None = None
    guestEmail: EmailStr | None = None
    guestName: str | None = None
    message: str = ""
    page: str | None = None
    timestamp: str | None = None
    image: str | None = None


class DepositRequest(BaseModel):
    user: dict | None = None
    coin: str | None = None
    network: str | None = None
    amount: float | None = Field(default=None, gt=0)
    narration: str | None = None
    receiptDataUrl: str | None = None
    timestamp: str | None = None


class SubscribeRequest(BaseModel):
    email: EmailStr


# ---------- Admin ----------

class AdminStats(BaseModel):
    users: int = 0
    confirmed: int = 0
    total_balance: float = 0.0
    total_profit: float = 0.0
    open_investments: int = 0
    pending_transactions: int = 0
    transactions: int = 0
    subscribers: int = 0
    unread_messages: int = 0


class AdminUserPatch(BaseModel):
    plan: str | None = None
    is_admin: bool | None = None
    is_confirmed: bool | None = None
    balance: float | None = Field(default=None, ge=0)
    profit: float | None = Field(default=None, ge=0)


class AdminHoldRequest(BaseModel):
    minutes: int = Field(ge=1, le=10080)


class AdminActionRequest(BaseModel):
    reason: str | None = Field(default=None, max_length=1000)


class AdminInvestmentPatch(BaseModel):
    status: str | None = None  # 'active' | 'completed' | 'cancelled'
    amount: float | None = Field(default=None, gt=0)


class AdminTransactionPatch(BaseModel):
    status: str = Field(min_length=1, max_length=32)  # 'Completed' | 'Rejected'


class AdminTransactionCreate(BaseModel):
    type: str  # 'Deposit' | 'Withdrawal' | 'Profit'
    amount: float = Field(gt=0)
    description: str = ""
    status: str = "Completed"
    method: str | None = Field(default=None, max_length=32)
    coin: str | None = None
    network: str | None = None
    address: str | None = None
    cash_recipient: str | None = Field(default=None, max_length=255)
    cash_phone: str | None = Field(default=None, max_length=64)
    cash_address: str | None = Field(default=None, max_length=5000)
    cash_country: str | None = Field(default=None, max_length=64)
    cash_note: str | None = Field(default=None, max_length=255)
    narration: str | None = None


class AdminInvestmentPublic(InvestmentPublic):
    user_email: EmailStr
    user_name: str | None = None


class AdminTransactionPublic(TransactionPublic):
    user_email: EmailStr
    user_name: str | None = None