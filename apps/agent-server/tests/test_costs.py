"""What model use costs and the daily limits: every call is counted, prices an admin enters, and a count that survives a restart."""
import asyncio
import re
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from examples.support_agent import support_agent
from northcx.access import AccessControl
from northcx.budget_settings import BudgetSettings
from northcx.guardrails import GuardrailContext, LLMPolicy
from northcx.model_prices import ModelPrices
from northcx.providers import Capabilities, Price, ProviderRegistry
from northcx.reliability import ReliableLLM, UsageLedger
from northcx.runtime import Runtime
from northcx.server import create_app
from northcx.spending import LimitReached
from northcx.store import InMemoryStore
from northcx.trace import TraceStore
from northcx.types import LLMRequest, LLMResponse
from northcx.vault import TenantLLM, Vault

NORTHCX = Path(__file__).resolve().parents[1] / "northcx"
KEY = "boot" * 10
H = {"authorization": f"Bearer {KEY}"}
ASK = LLMRequest(system="s", messages=[{"role": "user", "content": "hi"}])


class Service:
    """A model service that answers under a longer name than it was asked for: 1,000 tokens read, 500 written."""

    def __init__(self, name="pub", model="big", prices=None, reply="ok"):
        self.name, self.default_model, self.prices, self.reply, self.calls = name, model, prices or {}, reply, 0
        self.capabilities = Capabilities(tools=True)

    async def complete(self, req):
        self.calls += 1
        return LLMResponse(content=[{"type": "text", "text": self.reply}], model=f"{req.model or self.default_model}-20261201", usage={"input_tokens": 1000, "output_tokens": 500})


def server(service=None, fallbacks=(), agent=None, wrap=lambda llm: llm):
    registry = ProviderRegistry()
    registry.register(service or Service(), default=True)
    rt = Runtime(wrap(ReliableLLM(registry, list(fallbacks), retries=0, timeout=None)), InMemoryStore(), TraceStore(), ledger=UsageLedger())
    rt.pricing = registry.price_for
    rt.budget_settings = rt.ledger.settings = BudgetSettings()
    rt.model_prices = ModelPrices(rt.budget_settings.repo)
    return TestClient(create_app(rt, rt.traces, {"support": agent or support_agent()}, access=AccessControl(bootstrap_key=KEY))), rt


def price(c, model="pub:big", read=2, written=8):
    return c.put("/v1/models/prices", headers=H, json={"model": model, "inputPerMillion": read, "outputPerMillion": written})


def test_a_price_entered_in_the_app_costs_the_next_answer_even_when_the_model_answers_under_a_longer_name():
    c, rt = server()
    assert c.get("/v1/models/prices", headers=H).json() == {"currency": "USD", "models": [{"model": "pub:big", "inUse": True, "source": None, "counts": False, "price": None}]}
    asyncio.run(rt.run(support_agent(), "s1", "hello"))
    assert c.get("/v1/usage", headers=H).json()["totals"] == {"tokens": 1500, "cost": 0.0}
    assert price(c).json() == {"model": "pub:big", "inUse": True, "source": "app", "counts": True, "price": {"inputPerMillion": 2.0, "outputPerMillion": 8.0, "currency": "USD"}}
    asyncio.run(rt.run(support_agent(), "s2", "hello"))
    out = c.get("/v1/usage", headers=H).json()
    assert out["totals"] == {"tokens": 3000, "cost": 0.006} and out["today"]["cost"] == pytest.approx(0.006)        # 1000 at 2 and 500 at 8, for a million
    assert [m["name"] for m in out["byModel"]] == ["pub:big"]


def test_the_apps_price_wins_over_the_files_and_removing_it_brings_the_files_back():
    c, _ = server(Service(prices={"big": Price(3, 15)}))
    assert c.get("/v1/models/prices", headers=H).json()["models"][0]["source"] == "file"
    assert price(c, read=0, written=0).json()["price"]["inputPerMillion"] == 0
    assert c.delete("/v1/models/prices", params={"model": "pub:big"}, headers=H).json() == {"cleared": True}
    back = c.get("/v1/models/prices", headers=H).json()["models"][0]
    assert back["source"] == "file" and back["price"]["outputPerMillion"] == 15
    assert c.delete("/v1/models/prices", params={"model": "pub:big"}, headers=H).status_code == 404


def test_a_wrong_price_is_refused_with_a_reason():
    c, _ = server()
    assert price(c, model="pub:typo").status_code == 404 and "pub:typo" in price(c, model="pub:typo").json()["error"]["message"]
    for read, written, what in ((-1, 8, "reading"), (2, 1e9, "writing")):
        r = price(c, read=read, written=written)
        assert r.status_code == 400 and what in r.json()["error"]["message"]
    assert c.get("/v1/models/prices", headers=H).json()["models"][0]["price"] is None


def test_a_spending_limit_needs_a_price_for_every_model_the_server_may_call():
    agent = support_agent()
    agent.model = "pub:small"
    c, _ = server(fallbacks=["pub:big", "pub:spare"], agent=agent)
    r = c.put("/v1/budgets", headers=H, json={"dailyMoneyLimit": 5})
    assert r.status_code == 400 and "no price in USD: pub:big, pub:small, pub:spare" in r.json()["error"]["message"]
    for m in ("pub:big", "pub:small", "pub:spare"):
        assert price(c, m).status_code == 200
    assert c.put("/v1/budgets", headers=H, json={"dailyMoneyLimit": 5}).status_code == 200
    euro = c.put("/v1/budgets", headers=H, json={"dailyMoneyLimit": 5, "currency": "EUR"})
    assert euro.status_code == 400 and "no price in EUR" in euro.json()["error"]["message"]


def test_a_price_a_spending_limit_depends_on_cannot_be_removed():
    c, _ = server()
    price(c)
    c.put("/v1/budgets", headers=H, json={"dailyMoneyLimit": 5})
    assert c.delete("/v1/models/prices", params={"model": "pub:big"}, headers=H).status_code == 409
    assert c.delete("/v1/budgets", headers=H).json() == {"cleared": True}
    assert c.delete("/v1/models/prices", params={"model": "pub:big"}, headers=H).status_code == 200


def test_the_models_are_found_when_keys_can_be_stored():
    """With a master key another wrapper stands in front of the providers; the pages said no model was set up and every spending limit was refused."""
    c, _ = server(Service(prices={"big": Price(3, 15)}), wrap=lambda llm: TenantLLM(llm, Vault(None, None, None), BudgetSettings().repo))
    overview = c.get("/v1/models/overview", headers=H).json()
    assert overview["configured"] is True and [p["name"] for p in overview["providers"]] == ["pub"]
    assert c.put("/v1/budgets", headers=H, json={"dailyMoneyLimit": 5}).status_code == 200


async def test_a_safety_check_is_counted_against_the_agent_whose_reply_it_checks():
    service = Service()
    _, rt = server(service)
    check = LLMPolicy(rt.counted("safety checks", by_agent=True, stops=False), ["Be polite"])
    service.reply = '{"allow": true, "reason": ""}'
    agent = support_agent()
    agent.guardrails = [check]
    assert (await rt.run(agent, "s1", "hello")).status == "completed"
    assert service.calls == 2 and await rt.ledger.spent("support") == 3000
    await check.check_reply("hi", GuardrailContext("s", []))        # outside a conversation there is no agent to count it against
    assert await rt.ledger.spent("use:safety checks") == 1500 and await rt.ledger.spent("support") == 3000


async def test_other_use_is_counted_under_its_own_name_and_stops_at_the_limit():
    service = Service()
    c, rt = server(service)
    await rt.budget_settings.put({"dailyTokenLimit": 1000}, "ann")
    await rt.counted("drafting").complete(ASK)
    usage = c.get("/v1/usage", headers=H).json()
    assert usage["byUse"] == [{"name": "drafting", "tokens": 1500, "cost": 0.0}] and usage["byAgent"] == []
    assert usage["rows"][0]["agent"] is None and usage["rows"][0]["use"] == "drafting"
    with pytest.raises(LimitReached, match="midnight UTC"):
        await rt.counted("drafting").complete(ASK)
    await rt.counted("safety checks", stops=False).complete(ASK)
    assert service.calls == 2


def test_a_person_asking_for_help_after_the_limit_is_told_why():
    c, rt = server()
    asyncio.run(rt.budget_settings.put({"dailyTokenLimit": 1000}, "ann"))
    asyncio.run(rt.counted("drafting").complete(ASK))
    r = c.post("/v1/insights/ask", headers=H, json={"question": "How many conversations were there last week?"})
    assert r.status_code == 402 and r.json()["error"]["code"] == "budget" and "daily AI limit" in r.json()["error"]["message"]


def test_nothing_calls_the_runtimes_model_without_being_counted():
    """Only the turn itself and the counter may use it. The sandbox (rerun.py) is a runtime that shares the ledger."""
    direct = re.compile(r"runtime\.llm\.complete|(?<!getattr)\(runtime\.llm[,)]|llm=runtime\.llm\b")
    allowed = {"spending.py", "rerun.py", "system.py", "simulations.py", "costs.py", "model_prices.py"}
    found = {p.name for p in NORTHCX.rglob("*.py") if direct.search(p.read_text())}
    assert found <= allowed, f"use runtime.counted(...) in {sorted(found - allowed)}"


async def test_thinking_a_service_counts_only_in_the_total_is_counted_as_written():
    from northcx.providers.openai_compat import OpenAICompatibleLLM
    answer = {"model": "m", "choices": [{"finish_reason": "stop", "message": {"role": "assistant", "content": "hi"}}], "usage": {"prompt_tokens": 758, "completion_tokens": 102, "total_tokens": 1725}}
    client = httpx.AsyncClient(transport=httpx.MockTransport(lambda _: httpx.Response(200, json=answer)))
    res = await OpenAICompatibleLLM("p", "https://ai.example.com/v1", "m", "k", client=client).complete(ASK)
    assert res.usage == {"input_tokens": 758, "output_tokens": 967}
