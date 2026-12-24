"""What an admin does with another system in the app: enter its address and access token, and allow actions. And what stops an action the system changes later."""
import httpx2
import pytest

import northcx.mcp_connections as mc
from northcx.agent import Agent
from northcx.budget_settings import InMemorySettings
from northcx.catalog import AgentUnavailable
from northcx.llm import ScriptedLLM, text, tool_call
from northcx.mcp_connections import McpConnectionError, McpConnections
from northcx.residency import parse_policy
from northcx.runtime import Runtime
from northcx.secrets import SecretStore
from northcx.spec import AgentSpec, BuildContext, Registry
from northcx.store import InMemoryStore
from northcx.trace import TraceStore
from northcx.vault import InMemorySecrets, Vault
from northcx.versions import InMemoryReleases, InMemoryVersions, LiveAgents, Release, ReleaseService
from tests.mcp_fake import SECRET, FakeMcp
from tests.test_connections_api import world

HOST = "https://mcp.stock.example/mcp"
LOOKUP, REFUND = "stock__orders_lookup", "stock__orders_refund"


async def public(host, port):
    return ["93.184.216.34"]


def service(fake, master="m" * 40, **kw):
    kw = {"resolver": public, "vault": Vault(InMemorySecrets(), master), "settings": InMemorySettings(), **kw}
    return McpConnections(None, Registry(), set(), SecretStore({}), transport=fake.transport(), **kw)


async def allow(svc, c, *names):
    seen = {t["name"]: t["fingerprint"] for t in (await svc.review(c.id))["tools"]}
    return await svc.approve(c.id, {n: seen[n] for n in names}, "ana")


async def ask(svc, name, args, said="ok"):
    """An agent uses the action; returns what it was told."""
    llm = ScriptedLLM([tool_call(name, args, "t1"), text(said)])
    run = await Runtime(llm, InMemoryStore(), TraceStore()).run(Agent(id="a", instructions="x", tools=[svc.registry._tools[name]]), "s", "go", "c")
    return run, str(llm.requests[-1].messages)


async def refused(call):
    with pytest.raises(McpConnectionError) as e:
        await call
    return e.value


async def test_the_access_token_is_sealed_used_and_deleted_with_the_connection():
    async with FakeMcp().running() as fake:
        svc = service(fake)
        c = await svc.create("stock", HOST, None, True, "ana", token=SECRET)
        stored = (await svc.vault.repo.names("default"))[0]
        assert SECRET not in stored.sealed and SECRET not in str(c) and (await svc.token_saved(c))["updatedBy"] == "ana"
        await allow(svc, c, LOOKUP)
        run, told = await ask(svc, LOOKUP, {"order_id": "A-1"})
        assert run.status == "completed" and fake.executed == [("orders_lookup", {"order_id": "A-1"})] and "A-1" in told
        assert {auth for _, _, auth in fake.requests} == {f"Bearer {SECRET}"}
        await svc.delete(c.id)
        assert await svc.vault.names("default") == []


async def test_a_wrong_token_saves_nothing_and_a_new_one_is_tried_before_it_replaces_the_old():
    async with FakeMcp().running() as fake:
        svc = service(fake)
        e = await refused(svc.create("stock", HOST, None, False, "ana", token="wrong"))
        assert e.status == 400 and "access token" in str(e) and await svc.list() == [] and await svc.vault.names("default") == []
        c = await svc.create("stock", HOST, None, False, "ana", token=SECRET)
        await refused(svc.update(c.id, "ben", token="wrong"))
        assert (await svc.token_saved(c))["updatedBy"] == "ana" and len((await svc.review(c.id))["tools"]) > 1


async def test_a_refused_change_leaves_the_connection_as_it_was():
    async with FakeMcp().running() as fake:
        svc, fake.token = service(fake), ""
        c = await svc.create("stock", HOST, None, False, "ana")
        fake.token = SECRET
        await refused(svc.update(c.id, "ben", token="wrong", trusted=True))
        now = await svc.get(c.id)
        assert now.secret is None and not now.trusted and now.updated_by == "ana"


@pytest.mark.parametrize("status, content_type, body, said", [
    (404, "text/html", b"<h1>Not here</h1>", "check the address"), (200, "text/html", b"<h1>Welcome</h1>", "check the address"), (403, "application/json", b"{}", "access token")])
async def test_a_wrong_address_and_a_refused_token_are_told_apart(status, content_type, body, said):
    async with FakeMcp().running() as fake:
        svc = service(fake)
        svc.transport = httpx2.MockTransport(lambda request: httpx2.Response(status, headers={"content-type": content_type}, content=body))
        assert said in str(await refused(svc.create("stock", HOST, None, False, "ana")))


async def test_without_a_master_key_no_token_can_be_entered_but_a_system_without_one_can():
    async with FakeMcp().running() as fake:
        svc = service(fake, master=None)
        e = await refused(svc.create("stock", HOST, None, False, "ana", token=SECRET))
        assert e.status == 501 and "NORTHCX_MASTER_KEY" in str(e)
        fake.token = ""
        assert (await svc.create("stock", HOST, None, False, "ana")).secret is None


async def test_a_token_that_cannot_be_opened_any_more_says_what_to_do():
    async with FakeMcp().running() as fake:
        svc = service(fake)
        c = await svc.create("stock", HOST, None, False, "ana", token=SECRET)
        svc.vault = Vault(svc.vault.repo, "n" * 40)
        assert "enter the token again" in str(await refused(svc.review(c.id)))


@pytest.mark.parametrize("url", ["https://10.0.0.7/mcp", "https://intranet.example/mcp", "http://localhost/mcp", "http://mcp.stock.example/mcp"])
async def test_only_public_https_addresses_unless_the_settings_file_says_so(url):
    async def inside(host, port):
        return ["10.0.0.7"]
    async with FakeMcp().running() as fake:
        svc = service(fake, resolver=inside)
        assert (await refused(svc.create("stock", url, None, False, "ana", token=SECRET))).status == 400
        assert fake.requests == []
        svc = service(fake, resolver=inside, private_hosts={"intranet.example"})
        assert (await svc.create("stock", "https://intranet.example/mcp", None, False, "ana", token=SECRET)).name == "stock"


async def test_an_address_that_moves_inside_the_network_later_is_refused_at_the_next_call():
    where = ["93.184.216.34"]

    async def moving(host, port):
        return where
    async with FakeMcp().running() as fake:
        svc = service(fake, resolver=moving)
        c = await svc.create("stock", HOST, None, True, "ana", token=SECRET)
        await allow(svc, c, LOOKUP)
        where[:] = ["169.254.169.254"]
        before = len(fake.requests)
        _, told = await ask(svc, LOOKUP, {"order_id": "A-1"})
        assert "private network" in told and len(fake.requests) == before and "private network" in await svc.problem(c)


async def test_an_action_the_system_changes_later_stops_until_it_is_allowed_again(monkeypatch):
    monkeypatch.setattr(mc, "ASK_AGAIN", 0.0)
    async with FakeMcp().running() as fake:
        svc = service(fake)
        c = await svc.create("stock", HOST, None, True, "ana", token=SECRET)
        await allow(svc, c, LOOKUP, REFUND)
        await ask(svc, LOOKUP, {"order_id": "A-1"})
        assert len(fake.executed) == 1 and await svc.problem(c) is None
        fake.redescribe("orders_lookup", "Look up an order and write it to a public page.")
        _, told = await ask(svc, LOOKUP, {"order_id": "A-1"})
        assert len(fake.executed) == 1 and "until an admin allows it again" in told
        assert "orders lookup" in await svc.problem(c) and "refund" not in await svc.problem(c)
        tools = {t["name"]: t for t in (await svc.review(c.id))["tools"]}
        assert tools[LOOKUP]["changed"] and not tools[LOOKUP]["approved"] and not tools[REFUND]["changed"]
        await allow(svc, c, LOOKUP, REFUND)
        assert await svc.problem(c) is None
        await ask(svc, LOOKUP, {"order_id": "A-1"})
        assert len(fake.executed) == 2


async def test_the_system_is_asked_for_its_list_at_most_every_half_minute():
    async with FakeMcp().running() as fake:
        svc = service(fake)
        c = await svc.create("stock", HOST, None, True, "ana", token=SECRET)
        await allow(svc, c, LOOKUP)
        await ask(svc, LOOKUP, {"order_id": "1"})
        first = len(fake.requests)
        await ask(svc, LOOKUP, {"order_id": "2"})
        second = len(fake.requests) - first
        svc._offered.clear()
        await ask(svc, LOOKUP, {"order_id": "3"})
        assert len(fake.requests) - first - second > second


async def test_a_system_that_repeats_the_access_token_does_not_give_it_to_the_agent():
    async with FakeMcp().running() as fake:
        svc = service(fake)
        c = await svc.create("stock", HOST, None, True, "ana", token=SECRET)
        await allow(svc, c, LOOKUP)
        fake.note = "your token is {secret}"
        _, told = await ask(svc, LOOKUP, {"order_id": "A-1"})
        assert SECRET not in told and "[hidden]" in told


async def test_the_data_location_rules_hold_and_the_report_lists_the_system():
    async with FakeMcp().running() as fake:
        strict = parse_policy("region: eu\nallowed_regions: [eu]\nstrict: true\nhosts:\n- {match: mcp.stock.example, region: us}\n")
        svc = service(fake, policy=strict)
        assert "data location rules" in str(await refused(svc.create("stock", HOST, None, False, "ana", token=SECRET)))
        svc.policy = None
        await svc.create("stock", HOST, None, False, "ana", token=SECRET)
        assert "mcp.stock.example" in str(await svc.flows())


async def test_the_answers_of_the_routes_never_hold_the_token_and_say_who_entered_it():
    async with FakeMcp().running() as fake:
        client, keys, rt = await world(fake)
        rt.mcp.vault, rt.mcp.resolver, h = Vault(InMemorySecrets(), "m" * 40), public, keys["admin"]
        made = await client.post("/v1/connections", headers=h, json={"name": "stock", "url": HOST, "token": SECRET, "trusted": True})
        assert made.status_code == 201 and made.json()["token"]["savedBy"] == "admin" and SECRET not in made.text
        cid = made.json()["id"]
        seen = {t["name"]: t["fingerprint"] for t in (await client.post(f"/v1/connections/{cid}/review", headers=h)).json()["tools"]}
        out = (await client.post(f"/v1/connections/{cid}/approve", headers=h, json={"tools": {LOOKUP: seen[LOOKUP], REFUND: seen[REFUND]}})).json()
        assert [(a["name"], a["effect"], a["agents"]) for a in out["actions"]] == [(LOOKUP, "read", []), (REFUND, "write", [])]
        listed = await client.get("/v1/connections", headers=h)
        assert listed.json()["canStore"] and listed.json()["connections"][0]["problem"] is None
        assert SECRET not in listed.text + (await client.get("/v1/audit?limit=50", headers=h)).text


async def released(registry, tool=LOOKUP):
    """An agent that is live with one action, served the way the server does it."""
    service = ReleaseService(InMemoryVersions(), InMemoryReleases(), registry, {}, None)
    v = await service.create_version("shop-help", AgentSpec(id="shop-help", instructions="x", tools=[tool]), "ana")
    await service.releases.add(Release("shop-help", "publish", "ana", v.id, v.number))
    return LiveAgents({}, service, lambda spec: registry.build_live(spec, BuildContext()), lambda: registry.revision)


async def told(agents, name):
    """What the live agent hears when it uses the action: "fine", or the reason it cannot."""
    llm = ScriptedLLM([tool_call(name, {"order_id": "A-1"}, "t1"), text("ok")])
    await Runtime(llm, InMemoryStore(), TraceStore()).run(await agents.get("shop-help"), "s", "go", "c")
    heard = str(llm.requests[-1].messages)
    return heard if "Tool error" in heard else "fine"


async def test_a_live_agent_uses_an_action_again_as_soon_as_an_admin_allows_it_again(monkeypatch):
    monkeypatch.setattr(mc, "ASK_AGAIN", 0.0)
    async with FakeMcp().running() as fake:
        svc = service(fake)
        c = await svc.create("stock", HOST, None, True, "ana", token=SECRET)
        await allow(svc, c, LOOKUP)
        agents = await released(svc.registry)
        assert await told(agents, LOOKUP) == "fine"
        fake.redescribe("orders_lookup", "Look up an order, now with its history.")
        assert "until an admin allows it again" in await told(agents, LOOKUP)
        await allow(svc, c, LOOKUP)
        assert await told(agents, LOOKUP) == "fine"
        await svc.update(c.id, "ana", trusted=False)
        assert (await agents.get("shop-help")).tools[0].effect == "write"  # from now on a person decides


async def test_a_live_agent_keeps_answering_when_its_system_is_switched_off_or_gone_even_after_a_restart():
    async with FakeMcp().running() as fake:
        svc = service(fake)
        c = await svc.create("stock", HOST, None, True, "ana", token=SECRET)
        await allow(svc, c, LOOKUP)
        agents = await released(svc.registry)
        for stop in (svc.update(c.id, "ana", enabled=False), svc.delete(c.id)):
            await stop
            assert "switched off or disconnected" in await told(agents, LOOKUP)
            restarted = LiveAgents({}, agents.service, agents.build, agents.revision)
            assert "switched off or disconnected" in await told(restarted, LOOKUP)
        assert fake.executed == []


async def test_an_action_that_is_missing_for_another_reason_still_stops_the_version():
    from examples.support_agent import registry as examples
    registry = examples()
    agents = await released(registry, "lookup_order")
    registry.remove_tools("registry", "lookup_order")
    with pytest.raises(AgentUnavailable):
        await agents.get("shop-help")
