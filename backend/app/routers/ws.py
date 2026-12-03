"""WebSocket endpoints for live chat.

- /ws/visitor/{visitor_id}  (unauthenticated; keyed by the browser's stable visitor id)
- /ws/admin                 (JWT bearer token required + is_admin)

Connections RECEIVE pushes (new client messages / admin replies / typing) and
SEND typing signals. Messages themselves are written over REST, which then
broadcasts through the connection manager.
"""

from __future__ import annotations

import json

from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect

from ..database import SessionLocal
from ..deps import current_user_from_ws
from ..ws_manager import manager

router = APIRouter(prefix="/ws", tags=["websocket"])


def _load_frame(raw: str) -> dict | None:
    try:
        data = json.loads(raw)
        return data if isinstance(data, dict) else None
    except (TypeError, ValueError):
        return None


@router.websocket("/visitor/{visitor_id}")
async def ws_visitor(websocket: WebSocket, visitor_id: str) -> None:
    await manager.connect_visitor(visitor_id, websocket)
    try:
        while True:
            raw = await websocket.receive_text()
            frame = _load_frame(raw)
            if frame and frame.get("type") == "typing":
                await manager.send_to_admins({"type": "typing", "visitor_id": visitor_id, "typing": bool(frame.get("typing", True))})
    except WebSocketDisconnect:
        manager.disconnect_visitor(visitor_id, websocket)
    except Exception:  # noqa: BLE001
        manager.disconnect_visitor(visitor_id, websocket)


@router.websocket("/admin")
async def ws_admin(websocket: WebSocket) -> None:
    with SessionLocal() as db:
        user = current_user_from_ws(websocket, db)
        if not user or not user.is_admin:
            await websocket.close(code=4403)
            return
        await manager.connect_admin(websocket)
        try:
            while True:
                raw = await websocket.receive_text()
                frame = _load_frame(raw)
                if frame and frame.get("type") == "typing":
                    visitor_id = str(frame.get("visitor_id") or "").strip()
                    if visitor_id:
                        await manager.send_to_visitor(visitor_id, {"type": "typing", "visitor_id": visitor_id, "typing": bool(frame.get("typing", True))})
        except WebSocketDisconnect:
            manager.disconnect_admin(websocket)
        except Exception:  # noqa: BLE001
            manager.disconnect_admin(websocket)