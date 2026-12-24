"""What the AI models used and cost, the daily limits, and what each model costs."""
from __future__ import annotations

from typing import Any

from fastapi import FastAPI, Request

from northcx.api.common import _err
from northcx.api.cost_responses import LimitsCleared, LimitsSaved, ModelPrice, ModelPriceList, Usage
from northcx.api.deps import AppDeps
from northcx.api.setup_models import ModelPriceBody
from northcx.budget_settings import BudgetError, validate
from northcx.model_prices import price_list, unpriced
from northcx.providers.registry import registry_of
from northcx.spending import OTHER_USE


def summed(rows: list[dict[str, Any]], name: str) -> list[dict[str, Any]]:
    """Tokens and cost per `name`, the most used first."""
    acc: dict[str, dict[str, Any]] = {}
    for r in rows:
        a = acc.setdefault(r[name], {name: r[name], "tokens": 0, "cost": 0.0})
        a["tokens"] += r["tokens"]
        a["cost"] += r["cost"]
    return sorted(acc.values(), key=lambda a: (-a["cost"], -a["tokens"]))


def register(app: FastAPI, d: AppDeps) -> None:
    provider = d.provider
    record = d.record
    runtime = d.runtime

    @app.get("/v1/usage", responses={200: {"model": Usage}})
    async def usage(days: int = 7) -> Any:
        """Tokens and money per day, by agent, by model and by what else the models were used for, with today's count against the daily limits.
        Money counts only answers from models that have a price in the currency of the limits."""
        if not 1 <= days <= 90:
            return _err(400, "bad_request", "days must be from 1 to 90")
        ledger = runtime.ledger
        rows = []
        for r in await ledger.usage_rows(days):
            use = r["agent"].removeprefix(OTHER_USE) if r["agent"].startswith(OTHER_USE) else None
            rows.append({**r, "agent": None if use else r["agent"], "use": use})
        dims = [{**r, "name": r["key"]} for r in await ledger.usage_dims(days)]
        tokens, money, currency = await ledger.limits()
        return {"days": days, "currency": currency, "rows": rows,
                "byAgent": summed([r for r in rows if r["agent"]], "agent"),
                "byUse": summed([{**r, "name": r["use"]} for r in rows if r["use"]], "name"),
                "byModel": summed([r for r in dims if r["kind"] == "model"], "name"), "byTeam": summed([r for r in dims if r["kind"] == "team"], "name"),
                "totals": {"tokens": sum(r["tokens"] for r in rows), "cost": round(sum(r["cost"] for r in rows), 6)},
                "today": {"tokens": await ledger.spent(), "cost": await ledger.money_spent()},
                "limits": {"dailyTokenLimit": tokens, "dailyMoneyLimit": money, "setInApp": bool(await runtime.budget_settings.get()) if runtime.budget_settings else False}}

    @app.put("/v1/budgets", responses={200: {"model": LimitsSaved}})
    async def set_budgets(body: dict[str, Any], request: Request) -> Any:
        """Set the daily token limit, the daily spending limit and the currency. A spending limit needs a price, in that currency, for every model this server may call."""
        settings = runtime.budget_settings
        if settings is None:
            return _err(501, "not_configured", "Limits cannot be changed on this server")
        try:
            clean = validate({k: body.get(k) for k in ("dailyTokenLimit", "dailyMoneyLimit", "currency")})
        except BudgetError as e:
            return _err(400, "bad_request", str(e))
        if clean.get("dailyMoneyLimit", runtime.ledger.money_limit) is not None:
            if registry_of(runtime.llm) is None:
                return _err(400, "bad_request", "A spending limit needs a real AI model with a price; the offline demo model has none")
            currency = clean.get("currency", runtime.ledger.currency)
            if missing := await unpriced(runtime, await provider.all(), currency):
                return _err(400, "bad_request", f"A spending limit cannot be set yet, because these models have no price in {currency}: {', '.join(missing)}. Add their prices first")
        out = await settings.put(clean, d.actor(request, None))
        await record(request, "budget.set", "tenant", **out)
        return {"saved": True, "setHere": out}

    @app.delete("/v1/budgets", responses={200: {"model": LimitsCleared}})
    async def clear_budgets(request: Request) -> Any:
        """Go back to the limits in the server's settings file, or to none."""
        if runtime.budget_settings is None:
            return _err(501, "not_configured", "Limits cannot be changed on this server")
        gone = await runtime.budget_settings.clear()
        await record(request, "budget.clear", "tenant")
        return {"cleared": gone}

    async def entry(model: str) -> dict[str, Any] | None:
        return next((p for p in await price_list(runtime, await provider.all()) if p["model"] == model), None)

    @app.get("/v1/models/prices", responses={200: {"model": ModelPriceList}})
    async def model_prices() -> Any:
        """What each model costs for a million tokens: the ones this server is set up to call, and any others used in the last 30 days."""
        return {"currency": (await runtime.ledger.limits())[2], "models": await price_list(runtime, await provider.all())}

    @app.put("/v1/models/prices", responses={200: {"model": ModelPrice}})
    async def set_model_price(body: ModelPriceBody, request: Request) -> Any:
        """Enter what a model costs, in the currency of the limits. It applies from the next answer; costs already counted do not change."""
        if await entry(body.model) is None:
            return _err(404, "not_found", f"This server does not use a model named '{body.model}'")
        currency = (await runtime.ledger.limits())[2]
        try:
            await runtime.model_prices.set(body.model, body.inputPerMillion, body.outputPerMillion, currency, d.actor(request, None))
        except BudgetError as e:
            return _err(400, "bad_request", str(e))
        await record(request, "model_price.set", body.model, inputPerMillion=body.inputPerMillion, outputPerMillion=body.outputPerMillion, currency=currency)
        return await entry(body.model)

    @app.delete("/v1/models/prices", responses={200: {"model": LimitsCleared}})
    async def remove_model_price(model: str, request: Request) -> Any:
        """Remove a price entered in the app; the one in the providers file, if any, applies again. Refused while a spending limit depends on it."""
        found = await entry(model)
        if found is None or found["source"] != "app":
            return _err(404, "not_found", "No price was entered in the app for that model")
        _, money, currency = await runtime.ledger.limits()
        in_file = registry_of(runtime.llm)
        fallback = in_file.price_for(*model.split(":", 1)) if in_file is not None and ":" in model else None
        if money is not None and found["inUse"] and (fallback is None or fallback.currency != currency):
            return _err(409, "conflict", "The daily spending limit needs this price. Change the price, or remove the spending limit first")
        await runtime.model_prices.remove(model, d.actor(request, None))
        await record(request, "model_price.remove", model)
        return {"cleared": True}
