"""The shop an admin connects in the app: whose order it is, refunds that happen once and wait for a person, the sealed key, and the routes.

`FakeShop` answers the way a WooCommerce 11.4 shop did when it was asked the same things."""
import base64
import json

import httpx
import pytest
from fastapi.testclient import TestClient

from northcx.access import AccessControl
from northcx.agent import Agent, ToolContext
from northcx.approval_flow import ApprovalFlow
from northcx.audit import InMemoryAudit
from northcx.budget_settings import InMemorySettings
from northcx.known_emails import EmailMemory
from northcx.llm import ScriptedLLM, text, tool_call
from northcx.residency import parse_policy
from northcx.runtime import Runtime
from northcx.safety.pii import PIIDetection
from northcx.server import create_app
from northcx.shop import FIND, REFUND, FindOrder, RefundOrder, Shop
from northcx.spec import default_registry
from northcx.store import InMemoryStore
from northcx.tenancy import TENANT
from northcx.trace import TraceStore
from northcx.transfers import RouteSpec
from northcx.vault import InMemorySecrets, Vault
from northcx.woocommerce import ShopError

KEY = "admin-key-for-the-shop-tests-00000"
CK, CS = "ck_right", "cs_right-secret"
SHOP = "https://shop.example.com"


def refused(status, code, message):
    return httpx.Response(status, json={"code": code, "message": message, "data": {"status": status}})


class FakeShop:
    def __init__(self):
        self.orders = {12: self.order(12, "Jane@Home.example", "60.00"), 13: self.order(13, "bob@home.example", "240.00"), 14: self.order(14, "jane@home.example", "240.00", paid=False, status="pending"),
                       15: self.order(15, "jane@home.example", "120.00", method="bacs")}
        self.refunds: dict[int, list] = {}
        self.writes, self.password, self.sent, self.asked, self.lose = True, CS, [], [], ""

    @staticmethod
    def order(id_, email, total, paid=True, status="completed", method="card", number=None, currency="EUR"):
        return {"id": id_, "number": number or str(id_), "status": status, "currency": currency, "total": total, "date_created": "2026-12-20T10:00:00", "date_paid": "2026-12-20T10:01:00" if paid else None,
                "billing": {"first_name": "Jane", "address_1": "1 Hidden Street", "email": email, "phone": "555"}, "line_items": [{"name": "Trail shoes", "quantity": 1, "total": total, "sku": "s"}], "method": method}

    def shown(self, o):
        return {**{k: v for k, v in o.items() if k != "method"}, "refunds": [{"id": r["id"], "total": f"-{r['amount']}"} for r in self.refunds.get(o["id"], [])]}

    def __call__(self, r: httpx.Request) -> httpx.Response:
        self.asked.append((r.method, r.url.path, dict(r.url.params)))
        path = r.url.path.partition("/wp-json/wc/v3")[2]
        name, _, password = base64.b64decode(r.headers["authorization"].split()[1]).decode().partition(":")
        if (name, password) != (CK, self.password):
            return refused(401, "woocommerce_rest_cannot_view", "Sorry, you cannot list resources.")
        if path == "/data/currencies/current":
            return httpx.Response(200, json={"code": "EUR"})
        if path == "/orders":
            found = [o for o in self.orders.values() if r.url.params.get("search", "").casefold() in json.dumps(o).casefold()]
            return httpx.Response(200, json=[self.shown(o) for o in found])
        parts = path.split("/")
        order = self.orders.get(int(parts[2]))
        if r.method == "GET":
            if order is None:
                return refused(404, "woocommerce_rest_shop_order_invalid_id", "Invalid ID.")
            return httpx.Response(200, json=self.refunds.get(order["id"], []) if len(parts) == 4 else self.shown(order))
        if not self.writes:
            return refused(401, "woocommerce_rest_authentication_error", "The API key provided does not have write permissions.")
        if order is None:
            return httpx.Response(500, json={"code": "woocommerce_rest_invalid_order_id", "message": "Invalid order ID.", "data": 404})
        if order["method"] == "bacs":
            return httpx.Response(500, json={"code": "woocommerce_rest_cannot_create_order_refund", "message": "The payment gateway for this order does not support automatic refunds.", "data": 500})
        body = json.loads(r.content)
        if self.lose != "before":
            self.refunds.setdefault(order["id"], []).append({"id": 100 + len(self.sent), "amount": body["amount"], "meta_data": body["meta_data"]})
            self.sent.append((order["id"], body["amount"], body["reason"]))
        if self.lose:
            raise httpx.ReadTimeout("no answer", request=r)
        return httpx.Response(201, json=self.refunds[order["id"]][-1])


async def lookup(host, port):
    known = {"shop.example.com": "93.184.216.34", "other.example.com": "93.184.216.35", "shop.internal": "10.0.0.8"}
    if host not in known:
        raise OSError("unknown")
    return [known[host]]


def make(fake=None, master="m" * 40, private=(), policy=None):
    fake = fake or FakeShop()
    shop = Shop(InMemorySettings(), Vault(InMemorySecrets(), master), set(private), policy, httpx.MockTransport(fake), lookup)
    shop.registry = default_registry()
    shop.registry.add_tools("shop", shop.tools())
    return shop, fake


async def connected(**kw):
    shop, fake = make(**kw)
    await shop.save(SHOP, CK, CS, "ana")
    return shop, fake


async def wrote(*addresses, session="s1", **kw):
    memory = EmailMemory(key="k")
    await memory.note(session, " ".join(addresses))
    return ToolContext(session, None, None, emails=await memory.of(session), **kw)


# ---- connecting ----
async def test_a_shop_is_saved_only_after_the_key_worked():
    shop, fake = make()
    with pytest.raises(ShopError, match="refused the key"):
        await shop.save(SHOP, CK, "cs_wrong", "ana")
    assert await shop.get() is None and await shop.vault.names("default") == []
    cfg = await shop.save("Shop.Example.com/", CK, CS, "ana")
    assert cfg["address"] == SHOP and cfg["currency"] == "EUR" and cfg["canRefund"] is True and cfg["refundLimit"] is None
    assert CS not in json.dumps(cfg) and CS not in str(vars(shop.vault.repo)) and fake.sent == []


async def test_a_key_that_may_only_read_is_told_apart_without_changing_anything():
    fake = FakeShop()
    fake.writes = False
    shop, _ = await connected(fake=fake)
    assert (await shop.get())["canRefund"] is False
    with pytest.raises(ValueError, match="may only read"):
        await shop.review_refund(RefundOrder(order_number="12", amount=5, reason="late"), await wrote("jane@home.example"))


@pytest.mark.parametrize("address,says", [("http://shop.example.com", "https://"), ("ftp://shop.example.com", "https://"), ("https://a:b@shop.example.com", "Enter the address"),
                                          ("https://shop.example.com/?x=1", "Enter the address"), ("https://shop.example.com/../x", "Enter the address"), ("https://[::1", "https://"),
                                          ("https://shop.internal", "private network"), ("https://nowhere.example.com", "no server called")])
async def test_an_address_that_must_not_be_used_is_refused_before_anything_is_sent(address, says):
    shop, fake = make()
    with pytest.raises(ShopError, match=says):
        await shop.save(address, CK, CS, "ana")
    assert fake.asked == []


async def test_a_shop_inside_the_company_network_needs_the_settings_file_and_residency_is_kept():
    shop, _ = make(private={"shop.internal"})
    assert (await shop.save("https://shop.internal:8443/store", CK, CS, "ana"))["address"] == "https://shop.internal:8443/store"
    strict = parse_policy("region: eu\nallowed_regions: [eu]\nstrict: true\nhosts:\n  - {match: other.example.com, region: eu}\n")
    shop, _ = make(policy=strict)
    with pytest.raises(ShopError, match="data location rules"):
        await shop.save(SHOP, CK, CS, "ana")
    await shop.save("https://other.example.com", CK, CS, "ana")
    assert [(f["host"], f["status"]) for f in await shop.flows()] == [("other.example.com", "ok")]


async def test_the_key_goes_to_no_new_address_and_the_refund_limit_does_not_follow():
    shop, fake = await connected()
    await shop.allow_refunds(20, "ana")
    assert (await shop.save(SHOP, None, None, "ana"))["refundLimit"] == "20.00"
    asked = len(fake.asked)
    with pytest.raises(ShopError, match="Enter the key"):
        await shop.save("https://other.example.com", None, None, "ana")
    assert len(fake.asked) == asked
    assert (await shop.save("https://other.example.com", CK, CS, "ana"))["refundLimit"] is None
    with pytest.raises(ShopError, match="both parts"):
        await shop.save(SHOP, CK, None, "ana")


@pytest.mark.parametrize("answer,says", [
    (httpx.Response(301, headers={"location": "https://www.shop.example.com/wp-json/x?secret=1"}), "https://www.shop.example.com. Enter"),
    (httpx.Response(200, text="<html>A page"), "no WooCommerce shop"), (httpx.Response(503, text="<html>Down"), "error 503"),
    (httpx.Response(404, json={"code": "rest_no_route", "message": "No route"}), "without WooCommerce"),
    (httpx.ConnectError("no"), "did not answer"), (httpx.ConnectError("[SSL: CERTIFICATE_VERIFY_FAILED]"), "certificate"), (httpx.Response(200, content=b"x" * 3_000_000), "more than")])
async def test_each_way_a_shop_can_fail_says_what_to_do(answer, says):
    def shop_answers(request):
        if isinstance(answer, Exception):
            raise answer
        return answer
    shop = Shop(InMemorySettings(), Vault(InMemorySecrets(), "m" * 40), set(), None, httpx.MockTransport(shop_answers), lookup)
    with pytest.raises(ShopError) as e:
        await shop.save(SHOP, CK, CS, "ana")
    assert says in str(e.value) and "secret" not in str(e.value) and CS not in str(e.value)


async def test_without_a_master_key_or_for_another_organization_nothing_is_stored():
    shop, _ = make(master=None)
    with pytest.raises(ShopError, match="NORTHCX_MASTER_KEY"):
        await shop.save(SHOP, CK, CS, "ana")
    shop, _ = await connected()
    token = TENANT.set("acme")
    try:
        with pytest.raises(ShopError) as e:
            await shop.save(SHOP, CK, CS, "ana")
        assert e.value.status == 501
        with pytest.raises(ShopError, match="cannot be looked up"):
            await shop.find(FindOrder(order_number="12"), await wrote("jane@home.example"))
    finally:
        TENANT.reset(token)


# ---- whose order it is ----
async def test_an_order_is_shown_only_to_someone_who_wrote_its_email_address():
    shop, _ = await connected()
    jane = await wrote("I am JANE@home.example")
    got = await shop.find(FindOrder(order_number="#12"), jane)
    assert got["order"] == "12" and got["status"] == "completed" and got["total"] == "60.00" and got["items"] == [{"name": "Trail shoes", "quantity": 1, "total": "60.00"}]
    assert not any(x in json.dumps(got) for x in ("Hidden", "555", "home.example"))
    another, missing = await shop.find(FindOrder(order_number="13"), jane), await shop.find(FindOrder(order_number="999"), jane)
    assert another == missing and "No order has that number" in another["error"]
    assert "Ask the customer for the email" in (await shop.find(FindOrder(order_number="12"), ToolContext("s", None, None)))["error"]


async def test_a_list_of_guessed_addresses_proves_nothing():
    shop, _ = await connected()
    guesses = await wrote("jane@home.example", *[f"guess{i}@home.example" for i in range(5)])
    assert "error" in await shop.find(FindOrder(order_number="12"), guesses)


async def test_tries_are_limited_per_conversation_and_per_order():
    shop, _ = await connected()
    jane = await wrote("jane@home.example")
    for i in range(10):
        assert "No order" in (await shop.find(FindOrder(order_number=str(900 + i)), jane))["error"]
    assert "Too many" in (await shop.find(FindOrder(order_number="12"), jane))["error"]
    for i in range(20):
        await shop.find(FindOrder(order_number="13"), await wrote("jane@home.example", session=f"c{i}"))
    assert "Too many" in (await shop.find(FindOrder(order_number="#13"), await wrote("bob@home.example", session="late")))["error"]


async def test_a_shop_with_its_own_order_numbers_never_gives_the_order_that_has_that_id():
    shop, fake = await connected()
    fake.orders = {12: fake.order(12, "bob@home.example", "60.00", number="1055"), 55: fake.order(55, "jane@home.example", "80.00", number="12"), 56: fake.order(56, "jane@home.example", "9.00", number="SO-7"),
                   57: fake.order(57, "jane@home.example", "9.00", status="trash")}
    jane = await wrote("jane@home.example")
    assert (await shop.find(FindOrder(order_number="12"), jane))["total"] == "80.00"
    assert (await shop.find(FindOrder(order_number="so-7"), jane))["total"] == "9.00"
    assert "error" in await shop.find(FindOrder(order_number="57"), jane)


# ---- refunds ----
def ask(amount, number="12"):
    return RefundOrder(order_number=number, amount=amount, reason="Arrived late")


async def test_every_refund_waits_for_a_person_until_an_admin_allows_a_total_per_order():
    shop, fake = await connected()
    jane = await wrote("jane@home.example", idempotency_key="one")
    assert await shop.review_refund(ask(5), jane) == "Refund of 5.00 EUR on order 12 (paid 60.00)"
    with pytest.raises(ValueError, match="needs a person"):  # even if something forgot to ask
        await shop.refund(ask(5), jane)
    assert await shop.allow_refunds(20, "ana") == (None, await shop.get())
    assert await shop.review_refund(ask(15), jane) is None
    assert (await shop.refund(ask(15), jane))["refunded"] == "15.00" and fake.sent == [(12, "15.00", "Arrived late")]
    assert await shop.review_refund(ask(6), jane) == "Refund of 6.00 EUR on order 12 (paid 60.00, 15.00 refunded so far)"  # 21 in all
    fake.orders[12]["currency"] = "USD"
    assert await shop.review_refund(ask(1), jane)  # the limit is in the shop's own currency
    for wrong in (0, -1, 1.005):
        with pytest.raises(ShopError):
            await shop.allow_refunds(wrong, "ana")


@pytest.mark.parametrize("number,amount,says", [("12", 60.01, "At most 60.00 EUR"), ("12", 1.005, "too many decimals"), ("14", 5, "not paid"), ("13", 5, "No order has that number")])
async def test_a_refund_that_cannot_be_made_is_refused_before_a_person_is_asked(number, amount, says):
    shop, fake = await connected()
    with pytest.raises(ValueError, match=says):
        await shop.review_refund(ask(amount, number), await wrote("jane@home.example"))
    assert fake.sent == []


async def test_the_same_refund_is_made_once_even_when_the_answer_is_lost():
    shop, fake = await connected()
    jane = await wrote("jane@home.example", idempotency_key="one", approved=True)
    fake.lose = "after"
    assert (await shop.refund(ask(60), jane))["refunded"] == "60.00"  # the shop made it; its answer never came
    assert (await shop.refund(ask(60), jane))["refunded"] == "60.00" and len(fake.sent) == 1
    fake.lose, fake.orders[16] = "before", fake.order(16, "jane@home.example", "30.00")
    with pytest.raises(ShopError, match="Look at the order in the shop"):
        await shop.refund(ask(10, "16"), jane)


async def test_a_payment_method_that_cannot_send_money_back_is_reported_and_is_no_fault_of_the_connection():
    shop, fake = await connected()
    with pytest.raises(ShopError, match="does not support automatic refunds"):
        await shop.refund(ask(5, "15"), await wrote("jane@home.example", idempotency_key="one", approved=True))
    assert fake.sent == [] and await shop.problem() is None


# ---- switching off, and what the admin is told ----
async def test_switching_off_and_removing_stop_agents_at_once():
    shop, fake = make()
    shop._offer(False)
    assert not {FIND, REFUND} & {t["name"] for t in shop.registry.describe()["tools"]}
    await shop.save(SHOP, CK, CS, "ana")
    assert {FIND, REFUND} <= {t["name"] for t in shop.registry.describe()["tools"]}
    jane = await wrote("jane@home.example", idempotency_key="one", approved=True)
    await shop.switch(False, "ana")
    asked = len(fake.asked)
    for call in (shop.find(FindOrder(order_number="12"), jane), shop.refund(ask(5), jane)):
        with pytest.raises(ShopError, match="offer to pass the customer to a person"):
            await call
    assert len(fake.asked) == asked
    await shop.remove()
    assert await shop.get() is None and await shop.vault.names("default") == [] and shop.registry.get(FIND) is not None
    assert not {FIND, REFUND} & {t["name"] for t in shop.registry.describe()["tools"]}


async def test_a_key_that_stops_working_shows_until_it_works_again():
    shop, fake = await connected()
    fake.password = "changed"
    with pytest.raises(ShopError):
        await shop.find(FindOrder(order_number="12"), await wrote("jane@home.example"))
    assert "refused the key" in await shop.problem()
    fake.password = CS
    await shop.find(FindOrder(order_number="12"), await wrote("jane@home.example"))
    assert await shop.problem() is None


# ---- a whole conversation ----
def shop_agent(shop, **kw):
    return Agent("support", "Help.", tools=shop.tools(), input_guardrails=[PIIDetection(mask_pii=True)], **kw)


async def test_the_model_never_sees_the_address_and_a_refund_waits_for_a_person_then_happens_once():
    shop, fake = await connected()
    llm = ScriptedLLM([tool_call(FIND, {"order_number": "12"}, "a"), text("It is done."), tool_call(REFUND, {"order_number": "12", "amount": 25, "reason": "Late"}, "b"), text("Your money is on its way.")])
    rt = Runtime(llm, InMemoryStore(), TraceStore())
    agent = shop_agent(shop)
    first = await rt.run(agent, "s1", "Where is order 12? I am jane@home.example")
    assert first.reply == "It is done." and "jane@home" not in json.dumps(await rt.store.load_messages("s1"), default=str) and '"60.00"' in json.dumps(first.trace.to_dict() if hasattr(first.trace, "to_dict") else [e.data for e in first.trace.events], default=str)
    second = await rt.run(agent, "s1", "Refund 25 please")  # the address was written a message earlier
    assert second.status == "needs_approval" and second.pending_approvals[0]["reason"] == "Refund of 25.00 EUR on order 12 (paid 60.00)" and fake.sent == []

    class Agents:
        async def get(self, agent_id, environment="production", session_id=""):
            return agent
    done = await ApprovalFlow(rt).resolve(Agents(), second.pending_approvals[0]["id"], True, "ana")
    assert done.approval.state == "executed" and fake.sent == [(12, "25.00", "Late")]


async def test_the_agent_hears_why_a_refund_was_not_put_to_a_person():
    shop, fake = await connected()
    llm = ScriptedLLM([tool_call(REFUND, {"order_number": "13", "amount": 5, "reason": "Late"}, "a"), text("I could not find it.")])
    rt = Runtime(llm, InMemoryStore(), TraceStore())
    out = await rt.run(shop_agent(shop), "s1", "Refund order 13, I am jane@home.example")
    assert out.status == "completed" and out.pending_approvals == [] and await rt.approvals.list() == []
    assert any(e.type == "error" and "No order has that number" in e.data["error"] for e in out.trace.events)


async def test_addresses_are_noted_only_for_an_agent_that_needs_them():
    rt = Runtime(ScriptedLLM([text("Hi."), text("Hi.")]), InMemoryStore(), TraceStore())
    await rt.run(Agent("plain", "Help."), "s1", "I am jane@home.example")
    assert rt.emails.repo.session("s1") == []
    await rt.run(Agent("front", "Help.", routes=[RouteSpec(agent="orders", when="about an order")]), "s2", "I am jane@home.example")
    assert len(rt.emails.repo.session("s2")) == 1


async def stored_emails(repo, exported, erase):
    memory = EmailMemory(repo, "k")
    await memory.note("s1", "jane@home.example and again JANE@home.example")
    await memory.note("s1", "nothing here")
    assert (await memory.of("s1")).has(" Jane@Home.example ") and not (await memory.of("s2"))
    assert not (await EmailMemory(repo, "other key").of("s1")).has("jane@home.example")
    await memory.note("s1", "b@home.example c@home.example d@home.example")
    known = await memory.of("s1")
    assert not known.has("jane@home.example") and known.has("d@home.example") and not known.has("") and not known.has(None)
    assert "home.example" not in json.dumps(await exported("s1")) and len((await exported("s1"))["known_emails"]) == 4
    assert (await erase("s1"))["knownEmails"] == 4 and not await memory.of("s1")


async def test_fingerprints_are_exported_and_erased():
    rt = Runtime(ScriptedLLM([]), InMemoryStore(), TraceStore())
    await stored_emails(rt.emails.repo, rt.privacy.export_session, rt.privacy.erase_session)


async def test_fingerprints_are_exported_and_erased_on_postgres(engine):
    from northcx.db import PgKnownEmails, PgPrivacy
    privacy = PgPrivacy(engine)
    await stored_emails(PgKnownEmails(engine), privacy.export_session, privacy.erase_session)


# ---- the routes ----
def test_only_an_admin_connects_a_shop_and_the_log_says_what_changed():
    shop, fake = make()
    rt, audit = Runtime(ScriptedLLM([]), InMemoryStore(), TraceStore()), InMemoryAudit()
    rt.shop = shop
    app = create_app(rt, rt.traces, {"support": shop_agent(shop)}, access=AccessControl(bootstrap_key=KEY), audit=audit)
    with TestClient(app, headers={"authorization": f"Bearer {KEY}"}) as c:
        assert c.get("/v1/shop").json()["settings"] is None
        bad = c.put("/v1/shop", json={"address": SHOP, "key": CK, "secret": "cs_wrong"})
        assert bad.status_code == 400 and "refused the key" in bad.json()["error"]["message"]
        got = c.put("/v1/shop", json={"address": SHOP, "key": CK, "secret": CS}).json()
        assert got["settings"]["canRefund"] and [(a["name"], a["effect"], a["agents"]) for a in got["actions"]] == [(FIND, "read", ["support"]), (REFUND, "write", ["support"])]
        assert c.post("/v1/shop/refund-limit", json={"amount": 25}).json()["settings"]["refundLimit"] == "25.00"
        assert c.post("/v1/shop/refund-limit", json={"amount": None}).json()["settings"]["refundLimit"] is None
        assert c.post("/v1/shop/enabled", json={"enabled": False}).json()["settings"]["enabled"] is False
        viewer = {"authorization": f"Bearer {c.post('/v1/keys', json={'name': 'v', 'role': 'viewer'}).json()['key']}"}
        assert c.get("/v1/shop", headers=viewer).status_code == 403 and c.put("/v1/shop", headers=viewer, json={"address": SHOP}).status_code == 403
        assert c.delete("/v1/shop").json() == {"deleted": True} and c.delete("/v1/shop").status_code == 404
        entries = [e for e in c.get("/v1/audit").json()["entries"] if e["action"].startswith("shop.")]
    assert {e["action"] for e in entries} == {"shop.save", "shop.refund_limit", "shop.disable", "shop.remove"} and CS not in json.dumps(entries)
    assert any(e["detail"].get("now") == "25.00" and e["detail"]["before"] == "none" for e in entries)
