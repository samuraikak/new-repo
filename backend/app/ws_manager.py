"""In-memory WebSocket connection manager for live chat."""

from __future__ import annotations

from fastapi import WebSocket


class ConnectionManager:
    def __init__(self) -> None:
        self._visitors: dict[str, set[WebSocket]] = {}
        self._admins: set[WebSocket] = set()

    async def connect_visitor(self, visitor_id: str, ws: WebSocket) -> None:
        await ws.accept()
        self._visitors.setdefault(visitor_id, set()).add(ws)

    def disconnect_visitor(self, visitor_id: str, ws: WebSocket) -> None:
        sockets = self._visitors.get(visitor_id)
        if sockets:
            sockets.discard(ws)
            if not sockets:
                self._visitors.pop(visitor_id, None)

    async def connect_admin(self, ws: WebSocket) -> None:
        await ws.accept()
        self._admins.add(ws)

    def disconnect_admin(self, ws: WebSocket) -> None:
        self._admins.discard(ws)

    async def send_to_visitor(self, visitor_id: str, data: dict) -> None:
        for ws in list(self._visitors.get(visitor_id, set())):
            try:
                await ws.send_json(data)
            except Exception:  # noqa: BLE001
                self.disconnect_visitor(visitor_id, ws)

    async def send_to_admins(self, data: dict) -> None:
        for ws in list(self._admins):
            try:
                await ws.send_json(data)
            except Exception:  # noqa: BLE001
                self.disconnect_admin(ws)


manager = ConnectionManager()