"""What each model costs, as an admin entered it under AI costs, per tenant.

NorthCX never guesses a price: providers change them, and a wrong one makes a spending limit wrong. A price entered in the app wins over the one in the
providers file. A price keeps the currency it was entered in, and counts only while that is the currency of the limits."""
from __future__ import annotations

from typing import Any

from .budget_settings import BudgetError, TenantSetting
from .providers.base import Price
from .providers.registry import UnknownModel, registry_of

MAX_PRICE = 100_000
RECENT_DAYS = 30


class ModelPrices(TenantSetting):
    KEY = "model_prices"

    async def find(self, model: str) -> Price | None:
        p = ((await self.get()) or {}).get(model)
        return Price(p["inputPerMillion"], p["outputPerMillion"], p["currency"]) if p else None

    async def set(self, model: str, input_per_million: Any, output_per_million: Any, currency: str, by: str) -> Price:
        for what, v in (("reading", input_per_million), ("writing", output_per_million)):
            if isinstance(v, bool) or not isinstance(v, (int, float)) or not 0 <= v <= MAX_PRICE:
                raise BudgetError(f"The price for {what} must be a number from 0 to {MAX_PRICE:,}, for a million tokens")
        price = Price(float(input_per_million), float(output_per_million), currency)
        saved = await self.repo.get(self.KEY) or {}
        await self.write({**saved, model: {"inputPerMillion": price.input_per_million, "outputPerMillion": price.output_per_million, "currency": currency}}, by)
        return price

    async def remove(self, model: str, by: str) -> bool:
        saved = await self.repo.get(self.KEY) or {}
        if model not in saved:
            return False
        await self.write({m: p for m, p in saved.items() if m != model}, by)
        return True


def configured_models(llm: Any, agents: list[Any]) -> list[str]:
    """Every model this server is set up to call: each provider's default, the fallbacks, the routing rules' and the ones agents name."""
    registry = registry_of(llm)
    if registry is None:
        return []
    named = [f"{n}:{registry.get(n).default_model}" for n in registry.names if registry.get(n).default_model]
    selector = getattr(llm, "selector", None)
    named += [*getattr(llm, "models", []), *(r.model for r in getattr(selector, "rules", [])), *(a.model for a in agents)]
    out = set()
    for m in filter(None, named):
        try:
            out.add(registry.qualify(m))
        except UnknownModel:        # an agent that names a provider this server no longer has: it cannot be called, so it cannot cost anything
            continue
    return sorted(out)


async def price_list(runtime: Any, agents: list[Any]) -> list[dict[str, Any]]:
    """Every model that is set up or was used lately, with its price and where the price came from."""
    configured, registry = set(configured_models(runtime.llm, agents)), registry_of(runtime.llm)
    used = {r["key"] for r in await runtime.ledger.usage_dims(RECENT_DAYS) if r["kind"] == "model"}
    _, _, currency = await runtime.ledger.limits()
    out = []
    for model in sorted(configured | used):
        price, source = await runtime.model_prices.find(model), "app"
        if price is None:
            provider, _, bare = model.partition(":")
            price, source = registry.price_for(provider, bare) if registry is not None else None, "file"
        out.append({"model": model, "inUse": model in configured, "source": source if price else None, "counts": price is not None and price.currency == currency,
                    "price": {"inputPerMillion": price.input_per_million, "outputPerMillion": price.output_per_million, "currency": price.currency} if price else None})
    return out


async def unpriced(runtime: Any, agents: list[Any], currency: str) -> list[str]:
    """The models this server may call that would spend without counting against a limit in `currency`."""
    return [p["model"] for p in await price_list(runtime, agents) if p["inUse"] and (p["price"] or {}).get("currency") != currency]
