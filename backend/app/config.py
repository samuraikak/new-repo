"""Application configuration from environment variables."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Database
    DATABASE_URL: str = "sqlite:///./stocknav.db"

    # Auth / security
    JWT_SECRET: str = "change-me-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 60 * 24  # 24h
    DEV_MODE: bool = False
    # Separate passphrase for the admin console (independent of member passwords).
    # Login as admin requires this PIN plus the owner email (ADMIN_EMAIL).
    ADMIN_PIN: str | None = None

    # Emails
    RESEND_API_KEY: str | None = None
    RESEND_FROM_EMAIL: str = "Stock Navigators <onboarding@resend.dev>"
    RESEND_AUDIENCE_ID: str | None = None
    ADMIN_EMAIL: str = "you@example.com"

    # Frontend origin (for confirm-email links + CORS)
    FRONTEND_URL: str = "http://localhost:5173"
    # Extra CORS origins, comma-separated
    CORS_ORIGINS: str = ""

    SEED_DEMO_USERS: bool = True

    @property
    def cors_origins(self) -> list[str]:
        extras = [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]
        return list(dict.fromkeys([self.FRONTEND_URL, *extras]))


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()