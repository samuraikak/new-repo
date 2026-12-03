"""Stock Navigators API — FastAPI application entrypoint."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import init_db
from .routers import account, admin, auth, chat, investments, notifications, notify, profiles, ws

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    if settings.SEED_DEMO_USERS:
        from .seed import seed_demo_users

        seed_demo_users()
    yield


app = FastAPI(title="Stock Navigators API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api")
app.include_router(admin.router, prefix="/api")
app.include_router(account.router, prefix="/api")
app.include_router(profiles.router, prefix="/api")
app.include_router(investments.router, prefix="/api")
app.include_router(chat.router, prefix="/api")
app.include_router(notify.router, prefix="/api")
app.include_router(notifications.router, prefix="/api")
app.include_router(ws.router)


@app.get("/")
def root() -> dict:
    return {"service": "stock-navigators-api", "status": "ok", "docs": "/docs"}


@app.get("/api/health")
def health() -> dict:
    return {"service": "stock-navigators-api", "status": "ok"}