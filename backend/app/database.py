"""Database engine and session management (SQLAlchemy 2)."""

from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import settings


class Base(DeclarativeBase):
    pass


database_url = settings.DATABASE_URL
# Normalise legacy/plain Postgres URLs (e.g. Render's `postgres://`) to the
# explicit psycopg2 dialect that SQLAlchemy 2 understands.
if database_url.startswith("postgres://"):
    database_url = database_url.replace("postgres://", "postgresql+psycopg2://", 1)
elif database_url.startswith("postgresql://"):
    database_url = database_url.replace("postgresql://", "postgresql+psycopg2://", 1)

connect_args = {}
if database_url.startswith("sqlite"):
    # allow access from multiple threads
    connect_args["check_same_thread"] = False

engine = create_engine(database_url, connect_args=connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Lightweight additive migrations for tables created before newer columns existed.
_MIGRATIONS: dict[str, list[tuple[str, str]]] = {
    "users": [
        ("hold_until", "DATETIME"),
        ("token_epoch", "INTEGER DEFAULT 0"),
        ("withdrawal_pin_hash", "VARCHAR(255)"),
        ("pin_attempts", "INTEGER DEFAULT 0"),
        ("pin_locked_until", "DATETIME"),
        ("is_frozen", "BOOLEAN DEFAULT 0"),
        ("frozen_at", "DATETIME"),
        ("frozen_reason", "TEXT"),
    ],
    "investments": [
        ("roi", "FLOAT DEFAULT 0"),
        ("duration_minutes", "INTEGER DEFAULT 0"),
    ],
    "transactions": [
        ("method", "VARCHAR(32)"),
        ("cash_recipient", "VARCHAR(255)"),
        ("cash_phone", "VARCHAR(64)"),
        ("cash_address", "TEXT"),
        ("cash_note", "VARCHAR(255)"),
    ],
    "chat_messages": [
        ("image", "TEXT"),
    ],
}


def _migrate() -> None:
    if not settings.DATABASE_URL.startswith("sqlite"):
        return
    with engine.connect() as conn:
        for table, columns in _MIGRATIONS.items():
            existing = {row[1] for row in conn.execute(text(f"PRAGMA table_info({table})"))}
            for name, ddl in columns:
                if name in existing:
                    continue
                conn.execute(text(f'ALTER TABLE {table} ADD COLUMN "{name}" {ddl}'))
        conn.commit()


def init_db() -> None:
    from . import models  # noqa: F401  (import registers models on Base)

    Base.metadata.create_all(bind=engine)
    _migrate()