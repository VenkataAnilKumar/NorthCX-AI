"""One number for each request. The app's server sends the number it gave the person's request (`x-request-id`), and any other caller may send its own;
without one it is made here. It goes back in the answer's header and stands in every log line the request causes, so an error on a screen can be found in the log."""
from __future__ import annotations

import copy
import logging
import re
import secrets
from contextvars import ContextVar
from typing import Any, Awaitable, Callable

from starlette.responses import JSONResponse

log = logging.getLogger("northcx.server")
HEADER = b"x-request-id"
REFERENCE: ContextVar[str | None] = ContextVar("northcx_reference", default=None)
_GIVEN = re.compile(r"[A-Za-z0-9-]{8,64}")  # it is written to the log, so nothing else gets in


class RequestReference:
    """The outermost part of the server, so that it also answers when anything inside it fails unexpectedly."""

    def __init__(self, app: Callable[..., Awaitable[None]]):
        self.app = app

    async def __call__(self, scope: dict[str, Any], receive: Any, send: Any) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        given = next((v.decode("latin-1") for k, v in scope["headers"] if k == HEADER), "")
        reference = given if _GIVEN.fullmatch(given) else secrets.token_hex(6)
        REFERENCE.set(reference)
        started = False

        async def named(msg: dict[str, Any]) -> None:
            nonlocal started
            if msg["type"] == "http.response.start":
                started = True
                msg = {**msg, "headers": [*msg.get("headers", []), (HEADER, reference.encode())]}
            await send(msg)

        try:
            await self.app(scope, receive, named)
        except Exception:
            if started:
                raise  # too late for another answer: the server ends the connection
            log.exception("%s %s failed", scope["method"], scope["path"])
            error = {"code": "internal", "message": "Something went wrong in NorthCX. Its log says what."}
            await JSONResponse({"error": error}, status_code=500)(scope, receive, named)


class _InLogs(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        reference = REFERENCE.get()
        record.reference = f"[{reference}] " if reference else ""
        return True


def log_config() -> dict[str, Any]:
    """The web server's own log settings, with the reference in each line and our own messages in the same form."""
    from uvicorn.config import LOGGING_CONFIG
    config = copy.deepcopy(LOGGING_CONFIG)
    config["filters"] = {"reference": {"()": _InLogs}}
    for handler in config["handlers"].values():
        handler["filters"] = ["reference"]
    config["formatters"]["default"]["fmt"] = "%(levelprefix)s %(reference)s%(message)s"
    config["formatters"]["access"]["fmt"] = '%(levelprefix)s %(reference)s%(client_addr)s - "%(request_line)s" %(status_code)s'
    config["loggers"]["northcx"] = {"handlers": ["default"], "propagate": False}
    return config
