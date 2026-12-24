"""Routes for the shop an admin connects in the app."""
from __future__ import annotations

from typing import Any

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from northcx.api.common import _err
from northcx.api.deps import AppDeps
from northcx.api.models import EnabledBody
from northcx.api.setup_models import RefundLimitBody, ShopBody
from northcx.api.shop_responses import ShopConnection
from northcx.api.staff_responses import Deleted
from northcx.catalog import AgentUnavailable
from northcx.shop import Shop
from northcx.woocommerce import ShopError


def register(app: FastAPI, d: AppDeps) -> None:
    record, actor = d.record, d.actor
    shop: Shop = d.runtime.shop

    def fail(e: ShopError) -> JSONResponse:
        return _err(e.status, {400: "bad_request", 404: "not_found", 409: "conflict", 501: "not_configured", 502: "shop_unavailable"}[e.status], str(e))

    async def view() -> dict[str, Any]:
        try:
            live = await d.provider.all()
        except AgentUnavailable:
            live = []
        actions = [{"name": t.name, "description": t.description, "effect": t.effect, "agents": sorted(a.id for a in live if any(x.name == t.name for x in a.tools))} for t in shop.tools()]
        return {"canStore": shop.vault.enabled, "settings": await shop.get(), "problem": await shop.problem(), "actions": actions}

    @app.get("/v1/shop", responses={200: {"model": ShopConnection}})
    async def shop_connection() -> Any:
        """The connected shop, what agents can do with it and which of them do. Never the key."""
        return await view()

    @app.put("/v1/shop", responses={200: {"model": ShopConnection}})
    async def save_shop(body: ShopBody, request: Request) -> Any:
        """Try the key in the shop and, if it works, save it. Leave the key out to keep the stored one."""
        if not (await d.access.limiter.hit(f"shop:{request.state.identity.key_id or 'open'}", 12))[0]:
            return d.too_many(60, "tries")
        try:
            cfg = await shop.save(body.address, body.key, body.secret, actor(request, None))
        except ShopError as e:
            await record(request, "shop.save", "shop", "failed", reason=str(e)[:200])
            return fail(e)
        await record(request, "shop.save", "shop", address=cfg["address"], canRefund=cfg["canRefund"], newKey=bool(body.key))
        return await view()

    @app.post("/v1/shop/enabled", responses={200: {"model": ShopConnection}})
    async def switch_shop(body: EnabledBody, request: Request) -> Any:
        """Switch the shop off, which stops look-ups and refunds at once, or on again."""
        try:
            await shop.switch(body.enabled, actor(request, None))
        except ShopError as e:
            return fail(e)
        await record(request, "shop.enable" if body.enabled else "shop.disable", "shop")
        return await view()

    @app.post("/v1/shop/refund-limit", responses={200: {"model": ShopConnection}})
    async def limit_refunds(body: RefundLimitBody, request: Request) -> Any:
        """Up to how much per order an agent may refund without a person. Null: every refund waits for a person."""
        try:
            before, cfg = await shop.allow_refunds(body.amount, actor(request, None))
        except ShopError as e:
            return fail(e)
        await record(request, "shop.refund_limit", "shop", before=before or "none", now=cfg["refundLimit"] or "none", currency=cfg["currency"])
        return await view()

    @app.delete("/v1/shop", responses={200: {"model": Deleted}})
    async def remove_shop(request: Request) -> Any:
        """Disconnect the shop and delete its key. Nothing changes in the shop itself."""
        try:
            await shop.remove()
        except ShopError as e:
            return fail(e)
        await record(request, "shop.remove", "shop")
        return {"deleted": True}
