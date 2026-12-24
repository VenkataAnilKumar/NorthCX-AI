"""Routes for privacy: export, erasure and retention."""
from __future__ import annotations

from typing import Any

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from northcx.api.common import who_is
from northcx.api.deps import AppDeps
from northcx.api.models import PrivacyRequestBody, RetentionBody
from northcx.api.responses import ConversationErased
from northcx.api.staff_responses import CustomerErased, CustomerExport
from northcx.privacy import customer_ref


def register(app: FastAPI, d: AppDeps) -> None:
    privacy = d.privacy
    record = d.record
    runtime = d.runtime

    # ---- privacy: export, erasure, retention ----
    async def export(customer_id: str, request: Request, **why: str) -> JSONResponse:
        data = await privacy.export_customer(customer_id)
        await record(request, "privacy.export", customer_ref(customer_id), sessions=len(data["sessions"]), **why)
        return JSONResponse(data, headers={"Cache-Control": "no-store", "Content-Disposition": 'attachment; filename="customer-export.json"'})

    async def erase(customer_id: str, request: Request, **why: str) -> dict[str, Any]:
        r = await privacy.erase_customer(customer_id)
        if runtime.context is not None:
            runtime.context.forget(customer_id)  # do not keep serving the cached copy
        await record(request, "privacy.erase.customer", customer_ref(customer_id), **r, **why)
        return r

    @app.post("/v1/privacy/export", responses={200: {"model": CustomerExport}})
    async def privacy_export_request(body: PrivacyRequestBody, request: Request) -> Any:
        """The customer goes in the body, never in a URL, so that they do not end up in logs. The reason is kept in the audit log."""
        cid = await who_is(privacy, body)
        return cid if isinstance(cid, JSONResponse) else await export(cid, request, reason=body.reason.strip())

    @app.post("/v1/privacy/erase", responses={200: {"model": CustomerErased}})
    async def privacy_erase_request(body: PrivacyRequestBody, request: Request) -> Any:
        cid = await who_is(privacy, body)
        return cid if isinstance(cid, JSONResponse) else await erase(cid, request, reason=body.reason.strip())

    @app.get("/v1/privacy/customers/{customer_id:path}/export")
    async def privacy_export(customer_id: str, request: Request) -> Any:
        return await export(customer_id, request)

    @app.delete("/v1/privacy/customers/{customer_id:path}")
    async def privacy_erase_customer(customer_id: str, request: Request) -> Any:
        return await erase(customer_id, request)

    @app.delete("/v1/privacy/sessions/{session_id:path}", responses={200: {"model": ConversationErased}})
    async def privacy_erase_session(session_id: str, request: Request) -> Any:
        r = await privacy.erase_session(session_id)
        await record(request, "privacy.erase.session", customer_ref(session_id), removed=r)
        return {"removed": r}

    @app.post("/v1/privacy/retention/run")
    async def privacy_retention(body: RetentionBody, request: Request) -> Any:
        r = await privacy.purge_idle(body.older_than_days)
        await record(request, "privacy.retention", f"older than {body.older_than_days:g} days", **r)
        return r
