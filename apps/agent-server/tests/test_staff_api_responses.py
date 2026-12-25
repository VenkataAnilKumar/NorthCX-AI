"""The answers behind the staff tabs (customers, knowledge, automations, quality, figures, people and the audit log), each checked against the model
that describes it: in memory, and on Postgres, where a stored value can come back as another type."""
import asyncio
import json
import time

import httpx
from fastapi.testclient import TestClient

from examples.support_agent import support_agent
from northcx.access import AccessControl
from northcx.alert_settings import AlertMail, AlertSettings
from northcx.alerts import AlertManager
from northcx.automations import AutomationService
from northcx.budget_settings import BudgetSettings, InMemorySettings
from northcx.channels.email import InMemoryEmailRepo
from northcx.channels.mailbox import Mailbox
from northcx.crawl_schedule import CrawlScheduler, InMemorySchedules
from northcx.crawler import Crawler
from northcx.customers import CustomerService, InMemoryNotes
from northcx.knowledge import InMemoryKnowledge
from northcx.llm import ScriptedLLM, text, tool_call
from northcx.memory import InMemoryMemories
from northcx.model_prices import ModelPrices
from northcx.runtime import Runtime
from northcx.server import create_app
from northcx.store import InMemoryStore
from northcx.trace import TraceStore
from northcx.vault import InMemorySecrets, Vault
from tests.test_agent_api_responses import HeaderClient, declared, make_caller
from tests.test_automations import KEY, PERSON
from tests.test_ingest_crawl import HOST, html, public, site
from tests import test_shop
from tests.test_mailbox import FORM, PASSWORD, FakeServer, lookup

CUSTOMER = "jane@example.com"
TIMED = {"id": "nightly", "name": "Nightly", "trigger": {"type": "schedule", "everyHours": 24}, "steps": [{"id": "figures", "kind": "report", "report": "quality", "days": 1}]}


def script():
    return ScriptedLLM([tool_call("handoff_to_human", {"reason": "asked"}, "t1"), text('{"verdict": "good", "reason": "Clear and honest."}'), text("It ships today.")])


def crawling(kb, jobs=None, schedules=None):
    client = httpx.AsyncClient(transport=httpx.MockTransport(site({"/": html("Home", "Welcome to help")})), follow_redirects=False)
    crawler = Crawler(kb, {HOST}, False, client, public, lambda s: asyncio.sleep(0), **({"jobs_repo": jobs} if jobs is not None else {}))
    return {"knowledge": kb, "crawler": crawler, "crawl_scheduler": CrawlScheduler(crawler, schedules or InMemorySchedules())}


def alert_manager(rt, state=None):
    settings = AlertSettings(rt.budget_settings.repo)
    return AlertManager(None, rt.monitor.repo, state=state, settings=settings, mail=AlertMail(settings, rt.mailbox), ledger=rt.ledger)


def in_memory():
    rt = Runtime(script(), InMemoryStore(), TraceStore(), memories=InMemoryMemories())
    rt.automations, rt.customers = AutomationService(), CustomerService(InMemoryNotes())
    rt.mailbox = Mailbox(InMemorySettings(), Vault(InMemorySecrets(), "m" * 40), InMemoryEmailRepo(), set(), None, FakeServer(), lookup)
    rt.shop, _ = test_shop.make()
    rt.budget_settings = rt.ledger.settings = BudgetSettings()
    return rt, {**crawling(InMemoryKnowledge()), "alerts": alert_manager(rt)}


def on_postgres(engine):
    from northcx import db
    from northcx.insights import InsightsService
    from northcx.outbox import Outbox
    from northcx.qa import RubricService
    settings = db.PgSettings(engine)
    rt = Runtime(script(), db.PgMemoryStore(engine), db.PgTraceStore(engine), db.PgApprovalStore(engine), Outbox(db.PgOutbox(engine)), db.PgHandoffs(engine), memories=db.PgMemories(engine), privacy=db.PgPrivacy(engine))
    rt.automations, rt.customers = AutomationService(db.PgAutomations(engine), settings), CustomerService(db.PgCustomerNotes(engine), settings)
    rt.coaching, rt.judgements, rt.rubrics = db.PgCoaching(engine), db.PgJudgements(engine), RubricService(settings)
    rt.mailbox = Mailbox(settings, Vault(db.PgSecrets(engine), "m" * 40), db.PgEmailRepo(engine), set(), None, FakeServer(), lookup)
    rt.shop, _ = test_shop.make()
    rt.ledger, rt.budget_settings, rt.model_prices = db.PgUsageLedger(engine), BudgetSettings(settings), ModelPrices(settings)
    rt.ledger.settings = rt.budget_settings
    rt.shop.settings, rt.shop.vault = settings, rt.mailbox.vault
    return rt, {**crawling(db.PgKnowledge(engine), db.PgCrawlJobs(engine), db.PgSchedules(engine)), "insights": InsightsService(db.PgInsightsSource(engine)),
                "feedback": db.PgFeedback(engine), "reviews": db.PgReviews(engine), "tags": db.PgTags(engine), "audit": db.PgAudit(engine), "alerts": alert_manager(rt, db.PgAlertState(engine))}


def staff_flows(rt, stores, models, seen):
    """Everything a team does in these tabs, once."""
    access = AccessControl(bootstrap_key=KEY)
    app = create_app(rt, rt.traces, {"support": support_agent()}, access=access, **stores)
    with TestClient(app) as client:                             # one event loop for all of it, as in the running server
        def person(name, role):
            secret = client.post("/v1/keys", headers=admin, json={"name": name, "role": role}).json()["key"]
            return make_caller(HeaderClient(client, {"authorization": f"Bearer {secret}"}), models, seen)
        admin = {"authorization": f"Bearer {KEY}"}
        call = make_caller(HeaderClient(client, admin), models, seen)
        token = client.post("/v1/chat-tokens", headers=admin, json={"sessionId": "web-1", "customerId": CUSTOMER}).json()["token"]
        customer = {"authorization": f"Bearer {token}"}
        chat = {"sessionId": "web-1", "message": "A person please, about order ORD-10442"}
        assert client.post("/v1/agents/support/chat", headers=customer, json=chat).json()["status"] == "escalated"
        client.post("/v1/sessions/web-1/feedback", headers=customer, json={"rating": 2})
        client.portal.call(rt.memories.remember, CUSTOMER, "Prefers email over phone calls", "web-1")
        knowledge(call)
        quality(call)
        customers(call)
        automations(call, person("ann", "release_manager"), person("ben", "release_manager"), person("rev", "reviewer"))
        client.portal.call(used, rt)
        costs(call)
        alerts(call)
        people(call)
        channels(call, rt.mailbox, client.portal)
        shop(call)
        assert call("POST", "/v1/privacy/erase", json={"customerId": CUSTOMER, "reason": "asked us to"})["sessions"] == 1


def knowledge(call):
    K, ONE = "/v1/knowledge", "/v1/knowledge/sources/{source_id}"
    call("POST", f"{K}/sources", json={"id": "web", "name": "Website"})
    call("PUT", f"{K}/sources/web", ONE, json={"name": "Help centre", "staleAfterDays": 30})
    assert call("GET", f"{K}/sources")["sources"][0]["staleAfterDays"] == 30
    doc, template = f"{K}/sources/web/documents/returns", ONE + "/documents/{external_id:path}"
    call("PUT", doc, template, json={"title": "Returns", "text": "# Returns\n\nSend it back within 30 days.", "sourceUpdatedAt": time.time()})
    call("GET", doc, template)
    call("POST", f"{K}/sources/web/import", ONE + "/import", params={"filename": "shipping.txt"}, content=b"Shipping takes two days.")
    assert len(call("GET", f"{K}/documents")["documents"]) == 2
    assert call("GET", f"{K}/search", params={"q": "send it back within 30 days"})["passages"]
    assert call("GET", f"{K}/index")["enabled"] is False
    call("DELETE", doc, template)
    call("POST", f"{K}/sources/web/crawl", ONE + "/crawl", json={"url": f"https://{HOST}/"})
    until(lambda: call("GET", f"{K}/crawls")["crawls"][0]["finishedAt"])
    schedule = call("POST", f"{K}/sources/web/schedule", ONE + "/schedule", json={"url": f"https://{HOST}/", "everyHours": 24})
    assert call("GET", f"{K}/schedules")["schedules"]
    call("POST", f"{K}/schedules/{schedule['id']}/enabled", K + "/schedules/{schedule_id}/enabled", json={"enabled": False})
    call("DELETE", f"{K}/schedules/{schedule['id']}", K + "/schedules/{schedule_id}")
    assert call("DELETE", f"{K}/sources/web", ONE)["documents"] >= 2


def quality(call):
    Q = "/v1/quality"
    rubric = call("GET", f"{Q}/rubric")
    call("PUT", f"{Q}/rubric", json={"criteria": [*rubric["criteria"], {"id": "polite", "label": "Says please", "weight": 1, "check": "reply_includes", "phrases": ["please"]}], "passMark": 80, "sample": 1})
    assert call("GET", "/v1/reviews/queue", params={"sample": 1})["queue"][0]["review"] is None
    client_review = {"verdict": "wrong", "handoff": "unneeded", "failures": ["wrong_answer"], "note": "It could have answered"}
    call("PUT", "/v1/sessions/web-1/review", "/v1/sessions/{session_id}/review", json=client_review)
    assert call("GET", "/v1/reviews/queue", params={"includeReviewed": True})["queue"][0]["review"]["verdict"] == "wrong"
    assert call("GET", "/v1/insights/review-quality")["reviewed"] == 1
    assert call("GET", f"{Q}/scorecards")["lowest"][0]["criteria"]
    call("POST", f"{Q}/judge", json={"sessionId": "web-1"})
    result = call("GET", f"{Q}/calibration")
    assert result["compared"] == 1 and result["model"]["disagreements"]
    call("DELETE", f"{Q}/rubric")
    note = call("POST", f"{Q}/coaching", json={"sessionId": "web-1", "about": "support", "note": "Look the order up before handing over."})
    assert call("GET", f"{Q}/coaching")["notes"]
    call("DELETE", f"{Q}/coaching/{note['id']}", Q + "/coaching/{note_id}")
    assert sum(day["conversations"] for day in call("GET", "/v1/insights/timeseries")["points"]) == 1
    assert call("GET", "/v1/insights/gaps")["messagesBeforeHandoff"]


def customers(call):
    C, who = "/v1/customers", {"customerId": CUSTOMER}
    call("PUT", f"{C}/settings", json={"enabled": True})
    call("GET", f"{C}/settings")
    note = call("POST", f"{C}/notes", json={**who, "note": "Asked for a callback."})
    record = call("POST", f"{C}/lookup", json=who)
    assert record["timeline"][0]["review"] == "wrong" and record["notes"] and record["facts"] and record["satisfaction"]["rated"] == 1
    assert call("POST", f"{C}/find", json={"orderNumber": "ORD-10442"})["matches"]
    call("POST", f"{C}/reveal", json={**who, "reason": "Calling them back"})
    exported = call("POST", "/v1/privacy/export", json={**who, "reason": "They asked for it"})
    assert exported["sessions"] and exported["customerNotes"] and exported["memories"]
    call("POST", f"{C}/notes/{note['id']}/delete", C + "/notes/{note_id}/delete", json=who)
    call("POST", f"{C}/facts/{record['facts'][0]['id']}/remove", C + "/facts/{fact_id}/remove", json={**who, "reason": "They asked us to forget it"})


def automations(admin, ann, ben, rev):
    A, ONE, RUN = "/v1/automations", "/v1/automations/{automation_id}", "/v1/automation-runs/{run_id}"
    admin("PUT", "/v1/automation-settings", json={"enabled": True})
    admin("GET", "/v1/automation-settings")
    ann("GET", "/v1/automations-catalog")
    ann("POST", A, json={"definition": PERSON})
    path = f"{A}/{PERSON['id']}"
    ann("PUT", path, ONE, json={"definition": {**PERSON, "name": "Brief to check"}})
    ann("POST", f"{path}/propose", f"{ONE}/propose")
    ben("POST", f"{path}/reject", f"{ONE}/reject", json={"note": "Say who it is for"})
    ann("PUT", path, ONE, json={"definition": PERSON})
    ann("POST", f"{path}/propose", f"{ONE}/propose")
    ben("POST", f"{path}/approve", f"{ONE}/approve", json={})
    run = ann("POST", f"{path}/run", f"{ONE}/run", json={})
    waiting = until(lambda: ann("GET", "/v1/automation-runs", params={"status": "waiting"})["runs"])
    assert waiting[0]["waiting"]["ask"] == PERSON["steps"][1]["ask"]
    rev("POST", f"/v1/automation-runs/{run['id']}/decision", f"{RUN}/decision", json={"approve": False, "note": "Not today"})
    steps = ann("GET", f"/v1/automation-runs/{run['id']}", RUN)["steps"]
    assert steps[0]["output"] and steps[1]["decidedBy"] == "rev"
    assert ann("GET", f"{path}/runs", f"{ONE}/runs")["runs"]
    ann("POST", f"{path}/pause", f"{ONE}/pause")
    ann("POST", f"{path}/resume", f"{ONE}/resume")
    ann("POST", A, json={"definition": TIMED})
    ann("POST", A, json={"definition": {**TIMED, "id": "on-order", "trigger": {"type": "webhook", "when": "input.total > 100"}}})
    assert ann("POST", f"{A}/on-order/secret", f"{ONE}/secret")["webhookSecret"]
    listed = ann("GET", A)["automations"]
    assert {a["id"]: bool(a["lastRun"]) for a in listed} == {PERSON["id"]: True, "nightly": False, "on-order": False}
    assert len(ann("GET", path, ONE)["versions"]) == 2
    ann("POST", f"{path}/retire", f"{ONE}/retire", json={"note": "No longer needed"})


def people(call):
    key = call("POST", "/v1/keys", json={"name": "New colleague", "role": "viewer", "expiresInDays": 30})
    call("POST", f"/v1/keys/{key['id']}/revoke", "/v1/keys/{key_id}/revoke")
    assert call("GET", "/v1/audit")["entries"] and call("GET", "/v1/audit/names")["actors"]
    assert call("GET", "/v1/audit/verify")["ok"] is True


async def used(rt):
    await rt.ledger.charge("support", 1500, 0.25, model="pub:big", team="Billing")
    await rt.ledger.charge("use:drafting", 700, model="pub:big")


def costs(call):
    out = call("GET", "/v1/usage")
    assert (out["byAgent"][0]["cost"], out["byUse"][0]["name"], out["byTeam"][0]["name"], out["today"]["tokens"]) == (0.25, "drafting", "Billing", 2200)
    assert call("GET", "/v1/models/prices")["models"][0]["price"] is None
    assert call("PUT", "/v1/models/prices", json={"model": "pub:big", "inputPerMillion": 2, "outputPerMillion": 8})["source"] == "app"
    call("DELETE", "/v1/models/prices", params={"model": "pub:big"})
    call("PUT", "/v1/budgets", json={"dailyTokenLimit": 50000})
    assert call("GET", "/v1/usage")["limits"] == {"dailyTokenLimit": 50000, "dailyMoneyLimit": None, "setInApp": True}
    call("DELETE", "/v1/budgets")


def alerts(call):
    assert call("GET", "/v1/alerts")["enabled"]
    assert call("PUT", "/v1/alerts/rules/slow-replies", "/v1/alerts/rules/{name}", json={"on": True, "threshold": 20, "windowMinutes": 60, "minSamples": 5})["threshold"] == 20
    call("PUT", "/v1/alerts/emails", json={"emails": ["me@shop.example"]})
    assert call("POST", "/v1/alerts/test")["delivery"]["status"] == "not_configured"


def shop(call):
    saved = call("PUT", "/v1/shop", json={"address": test_shop.SHOP, "key": test_shop.CK, "secret": test_shop.CS})
    assert saved["settings"]["canRefund"] and len(saved["actions"]) == 2
    assert call("POST", "/v1/shop/refund-limit", json={"amount": 25})["settings"]["refundLimit"] == "25.00"
    assert call("POST", "/v1/shop/enabled", json={"enabled": False})["settings"]["enabled"] is False
    assert call("GET", "/v1/shop")["problem"] is None
    call("DELETE", "/v1/shop")


def channels(call, mailbox, portal):
    saved = call("PUT", "/v1/channels/email", json={**FORM, "password": PASSWORD})
    assert saved["settings"]["address"] == "support@shop.example"
    mailbox.runtime.outbox.notifier = mailbox                    # as the server does when it starts
    mailbox.server.arrives()
    portal.call(mailbox.tick)
    email = next(c for c in call("GET", "/v1/channels")["channels"] if c["id"] == "email")
    assert email["lastReceivedAt"] and mailbox.server.sent[0]["To"] == "jane@example.com"
    call("POST", "/v1/channels/email/test", json={"to": "me@shop.example"})
    assert call("POST", "/v1/channels/email/enabled", json={"enabled": False})["settings"]["enabled"] is False
    assert call("GET", "/v1/channels/email")["skipped"] == 0
    call("DELETE", "/v1/channels/email")


def until(check):
    for _ in range(100):
        if found := check():
            return found
        time.sleep(0.05)
    raise AssertionError("it did not finish within five seconds")


def test_every_staff_route_answers_with_its_declared_shape_on_postgres(engine):
    rt, stores = on_postgres(engine)
    models, seen = declared(create_app(rt, rt.traces, {"support": support_agent()})), set()
    staff_flows(rt, stores, models, seen)
    assert len(seen) > 50 and seen <= set(models)


def test_an_organization_that_shares_the_server_learns_only_whether_the_audit_log_holds():
    from northcx.api.access_responses import AuditCheck
    assert json.loads(AuditCheck.model_validate({"ok": True}).model_dump_json(exclude_unset=True)) == {"ok": True}
