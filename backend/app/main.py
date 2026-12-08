"""Stock Navigators API — FastAPI application entrypoint."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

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
    from .backfill_ksyusha import backfill_ksyusha

    backfill_ksyusha()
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


def _service_info() -> dict:
    return {"service": "stock-navigators-api", "status": "ok", "docs": "/docs"}


@app.get("/api")
def root() -> dict:
    return _service_info()


@app.get("/api/health")
def health() -> dict:
    return {"service": "stock-navigators-api", "status": "ok"}


# Optionally serve the built frontend so the whole app runs as one service
# (frontend + API share an origin, so no CORS or VITE_API_URL wiring needed).
_dist_dir = Path(__file__).resolve().parents[2] / "dist"

if (_dist_dir / "index.html").is_file():
    _assets_dir = _dist_dir / "assets"
    if _assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(_assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def spa_fallback(full_path: str) -> FileResponse:
        if full_path.startswith(("api/", "ws/")):
            raise HTTPException(status_code=404, detail="Not found")
        candidate = (_dist_dir / full_path).resolve()
        if full_path and candidate.is_file() and _dist_dir.resolve() in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(_dist_dir / "index.html")
else:

    @app.get("/")
    def root_fallback() -> dict:
        return _service_info()
