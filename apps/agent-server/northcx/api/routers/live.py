"""Route for live updates: says at once when something new waits for a person."""
from __future__ import annotations

import json
from typing import Any

from fastapi import FastAPI, Request
from fastapi.responses import StreamingResponse

from northcx.api.common import _err
from northcx.api.deps import AppDeps
from northcx.live import LISTS


def register(app: FastAPI, d: AppDeps) -> None:
    access, runtime = d.access, d.runtime

    @app.get("/v1/live")
    async def live(request: Request) -> Any:
        """Server-sent events: `ready`, then `changed` with the names of the lists that changed (`approvals`, `handoffs`, `drafts`), only those this key may read.
        Nothing about the change itself is sent. Connect again when it ends, which is after 280 seconds at most. Needs PostgreSQL."""
        updates = runtime.live
        if updates is None:
            return _err(501, "not_configured", "Live updates need PostgreSQL. Ask for the lists every few seconds instead.")
        who = request.state.identity
        lists = frozenset(name for name, permission in LISTS.items() if who.can(permission))
        token = request.headers.get("authorization", "")[7:]

        async def still_allowed() -> bool:
            if who.open_mode:
                return True
            now, _ = await access.authenticate_detail(token)
            return now is not None and now.permissions == who.permissions

        async def events() -> Any:
            yield "event: ready\ndata: {}\n\n"
            async for news in updates.watch(who.tenant, lists, still_allowed):
                yield f"event: changed\ndata: {json.dumps({'lists': news})}\n\n" if news else ": still here\n\n"

        return StreamingResponse(events(), media_type="text/event-stream", headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"})
