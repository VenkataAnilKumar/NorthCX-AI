"""Read-only views for the Admin pages: the models and the policy library."""
from __future__ import annotations

from typing import Any

from fastapi import FastAPI

from northcx.api.deps import AppDeps
from northcx.providers.registry import registry_of


def register(app: FastAPI, d: AppDeps) -> None:
    runtime = d.runtime

    @app.get("/v1/models/overview")
    async def models_overview() -> Any:
        """The model providers (never their keys), the data policy and routing rules, the fallback order and today's spending against its limits."""
        llm = runtime.llm
        registry = registry_of(llm)
        ledger = runtime.ledger
        tok_limit, money_limit, cur = await ledger.limits()
        own = await runtime.budget_settings.get() if runtime.budget_settings else None
        budget = {"dailyTokenLimit": tok_limit, "dailyMoneyLimit": money_limit, "currency": cur, "setHere": own or {},
                  "tokensToday": await ledger.spent(), "moneyToday": await ledger.money_spent()}
        if registry is None:
            return {"configured": False, "providers": [], "budget": budget, "note": "No model providers are configured (the offline demo model is in use)."}
        sel = getattr(llm, "selector", None)
        tiers = getattr(sel, "tiers", {}) if sel is not None else getattr(llm, "provider_where", {})
        out = []
        for name in registry.names:
            p = registry.get(name)
            caps = p.capabilities
            out.append({"name": name, "defaultModel": p.default_model, "isDefault": registry.default.name == name, "tier": tiers.get(name, "public-cloud" if sel is None else "public-cloud"),
                        "capabilities": {"tools": caps.tools, "parallelTools": caps.parallel_tools, "images": caps.images, "documents": caps.documents, "maxContextTokens": caps.max_context_tokens},
                        "prices": {m: {"inputPerMillion": pr.input_per_million, "outputPerMillion": pr.output_per_million, "currency": pr.currency} for m, pr in p.prices.items()}})
        routing: dict[str, Any] | None = None
        if sel is not None:
            routing = {"policy": {"sensitive": list(sel.policy.sensitive), "normal": list(sel.policy.normal), "publicCloudAllowedAgents": sorted(sel.policy.public_agents)},
                       "sensitiveTopics": list(sel.topics),
                       "rules": [{"name": r.name, "when": r.when, "use": {"tier": r.tier} if r.tier else {"model": r.model}} for r in sel.rules],
                       "qualification": {"required": sel.qualification_required, "exempt": sorted(sel.exempt)}}
        return {"configured": True, "providers": out, "fallbacks": list(getattr(llm, "models", [])), "routing": routing, "budget": budget,
                "note": "Keys are never shown. Providers, prices and rules are set in the providers and routing files."}

    @app.get("/v1/policies")
    async def policies() -> Any:
        """The policy library: what each ready-made policy does, an example setting, and the allow and block cases that prove it."""
        from northcx.policies import CASES, DESCRIPTIONS
        out: dict[str, Any] = {}
        for name, config, kind, payload, allow in CASES:
            p = out.setdefault(name, {"name": name, "description": DESCRIPTIONS.get(name, ""), "exampleConfig": config, "cases": []})
            shown = payload if isinstance(payload, str) else {"tool": payload[0], "input": {k: ("not a number" if isinstance(v, float) and v != v else v) for k, v in payload[1].items()}}
            p["cases"].append({"on": kind, "input": shown, "expected": "allowed" if allow else "blocked"})
        for name, desc in DESCRIPTIONS.items():
            out.setdefault(name, {"name": name, "description": desc, "exampleConfig": {}, "cases": []})
        return {"policies": sorted(out.values(), key=lambda p: p["name"]),
                "note": "Every policy ships with cases that the test suite runs; a change that weakens a policy fails a test. Policies are chosen per agent in its definition."}
