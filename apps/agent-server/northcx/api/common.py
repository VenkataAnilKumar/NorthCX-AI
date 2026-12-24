"""Small helpers shared by every router."""
from __future__ import annotations

import logging
import re
from pathlib import Path
from typing import TYPE_CHECKING

from fastapi.responses import JSONResponse

from northcx.spending import LimitReached

if TYPE_CHECKING:
    from northcx.api.models import CustomerLookupBody
    from northcx.privacy import PrivacyService

log = logging.getLogger("northcx.api")
STATIC_DIR = Path(__file__).resolve().parent.parent / "static"  # the browser SDK files served at /sdk
SDK_FILES = {n: STATIC_DIR / n for n in ("northcx-widget.js", "northcx-client.js")}


def _pieces(reply: str, size: int = 40) -> list[str]:
    """Split a reply at word boundaries into pieces of about `size` characters; joining them gives the reply back exactly."""
    out, cur = [], ""
    for part in re.findall(r"\S+\s*|\s+", reply):
        if cur and len(cur) + len(part) > size:
            out.append(cur)
            cur = ""
        cur += part
    return out + ([cur] if cur else [])


def _err(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status_code=status)


def model_failed(e: Exception, what: str) -> JSONResponse:
    """The answer when a call to the AI model did not work: the daily limit is used up, or the model could not be reached."""
    if isinstance(e, LimitReached):
        return _err(402, "budget", str(e))
    log.error("%s failed", what, exc_info=e)
    return _err(502, "model_unavailable", "The model could not be reached; try again")


async def who_is(privacy: PrivacyService, body: CustomerLookupBody) -> str | JSONResponse:
    """The customer a request is about: the identifier given, or the customer of the conversation named."""
    if body.customer_id and body.session_id or not (body.customer_id or body.session_id):
        return _err(400, "bad_request", "Give either customerId or sessionId")
    if body.customer_id:
        return body.customer_id.strip()
    cid = await privacy.backend.customer_for_session(body.session_id)
    return cid if cid else _err(404, "not_found", "No customer is linked to that conversation")
