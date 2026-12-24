"""Alerts an admin sets up in the app: when each one is raised, who gets an email, and the ones about the daily AI limit."""
import asyncio

import httpx
import pytest
from fastapi.testclient import TestClient

from examples.support_agent import support_agent
from northcx.access import AccessControl
from northcx.alert_settings import AlertMail, AlertSettings
from northcx.alerts import AlertConfigError, AlertManager, AlertRule, WebhookAlerts
from northcx.audit import InMemoryAudit
from northcx.budget_settings import BudgetSettings, InMemorySettings
from northcx.channels.email import SmtpError
from northcx.llm import ScriptedLLM
from northcx.monitor import InMemoryMonitor
from northcx.reliability import UsageLedger
from northcx.runtime import Runtime
from northcx.server import create_app
from northcx.store import InMemoryStore
from northcx.trace import TraceStore
from tests.test_alerts import FakeInsights, no_wait
from tests.test_mailbox import FORM, PASSWORD, world as mailbox_world

KEY = "boot" * 10
H = {"authorization": f"Bearer {KEY}"}
SUPPORT = "support@shop.example"


class Post:
    """A mail server that keeps what it is given, or refuses some addresses."""

    def __init__(self):
        self.sent, self.refuse = [], set()

    async def send(self, msg):
        if msg["To"] in self.refuse:
            raise SmtpError(f"recipient refused: ['{msg['To']}']")
        self.sent.append(msg)

    def got(self):
        return [(m["To"], m["Subject"]) for m in self.sent]


def manager(emails=("ana@shop.example",), rules=None, notifier=None):
    settings, post, ins, now = AlertSettings(), Post(), FakeInsights(), [1_800_000_000.0]
    ledger = UsageLedger()
    ledger.settings = BudgetSettings()
    m = AlertManager(ins, InMemoryMonitor(), rules, notifier, clock=lambda: now[0], sleep=no_wait, settings=settings, mail=AlertMail(settings, None, (post, SUPPORT)), ledger=ledger)
    settings.repo._items[("default", settings.KEY)] = {"emails": list(emails)}
    return m, ins, post, now


async def look(m):
    fired = await m.evaluate()
    await m.settle()
    return [e["rule"] for e in fired]


def api(m):
    rt = Runtime(ScriptedLLM([]), InMemoryStore(), TraceStore())
    ac = AccessControl(bootstrap_key=KEY)
    audit = InMemoryAudit()
    return TestClient(create_app(rt, rt.traces, {"support": support_agent()}, access=ac, alerts=m, audit=audit)), ac, audit


# ---- emails ----
async def test_people_hear_once_that_something_started_and_once_that_it_is_over():
    m, ins, post, now = manager()
    ins.err = (0.25, 80)
    assert await look(m) == ["error-rate-high"]
    for _ in range(3):  # it goes on for three hours: the page keeps the reminders, nobody gets another email
        now[0] += 3600
        assert await look(m) == ["error-rate-high"]
    ins.err = (0.02, 90)
    await look(m)
    assert post.got() == [("ana@shop.example", "Answers are failing"), ("ana@shop.example", "Over: Answers are failing")]
    first, last = (p.get_content() for p in post.sent)
    assert "25% of answers failed in the last 15 minutes. The limit is 10%, and 80 were counted." in first and "status page" in first
    assert "Over: 2% of answers failed in the last 15 minutes." in last
    assert post.sent[0]["Auto-Submitted"] == "auto-generated" and SUPPORT in post.sent[0]["From"]


async def test_an_alert_that_comes_and_goes_is_emailed_at_most_once_an_hour_and_is_not_forgotten():
    m, ins, post, now = manager()
    for _ in range(4):
        ins.err = (0.25, 80)
        await look(m)
        now[0] += 120
        ins.err = (0.0, 80)
        await look(m)
        now[0] += 120
    assert len(post.sent) == 2 and len(m.local.events) == 8  # the first start and end; the page shows them all
    ins.err = (0.25, 80)
    await look(m)
    assert len(post.sent) == 2
    now[0] += 3600  # now it stays: the reminder tells them after all
    await look(m)
    assert [s for _, s in post.got()][2:] == ["Answers are failing"]


async def test_each_person_gets_their_own_email_and_a_second_attempt_skips_those_who_have_theirs():
    m, ins, post, _ = manager(["ana@shop.example", "ben@shop.example"])
    post.refuse = {"ben@shop.example"}
    ins.err = (0.25, 80)
    await look(m)
    assert post.got() == [("ana@shop.example", "Answers are failing")]
    e = m.local.events[-1]["email"]
    assert (e["status"], e["attempts"], e["error"]) == ("failed", 3, "SmtpError") and "ben@" not in str(m.local.events)
    assert (await m.status())["undelivered"] == 1


async def test_the_email_and_the_webhook_do_not_depend_on_each_other_and_the_webhook_is_not_told_about_the_email():
    bodies = []
    hook = WebhookAlerts("https://hooks.example.com/a", "s", httpx.AsyncClient(transport=httpx.MockTransport(lambda r: bodies.append(r.content) or httpx.Response(503))))
    m, ins, post, _ = manager(notifier=hook)
    ins.err = (0.25, 80)
    await look(m)
    e = m.local.events[-1]
    assert e["delivery"]["status"] == "failed" and e["email"]["status"] == "sent" and len(post.sent) == 1
    assert b'"title": "Answers are failing"' in bodies[0] and b'"email"' not in bodies[0]


async def test_an_alert_from_an_automation_is_emailed_too():
    m, _, post, _ = manager()
    await m.raise_routine_alert("watch", "critical", "Routine 'Watch': two tests fail.")
    await m.settle()
    assert post.got() == [("ana@shop.example", "An automation raised an alert")] and "two tests fail" in post.sent[0].get_content()


def test_the_mailbox_customers_write_to_never_gets_an_alert():
    m, _, post, _ = manager(emails=())
    with pytest.raises(AlertConfigError, match="Agents answer the mail"):
        asyncio.run(m.settings.save_emails(["Support@shop.example "], SUPPORT, "ana"))
    asyncio.run(m.settings.save_emails([SUPPORT, "ana@shop.example"], None, "ana"))  # saved before that mailbox was connected
    asyncio.run(m.send_test())
    assert [to for to, _ in post.got()] == ["ana@shop.example"]


async def test_alerts_go_through_the_mailbox_set_up_in_the_app_and_say_why_when_they_cannot():
    box, server, _ = mailbox_world()
    settings = AlertSettings(box.settings)
    m = AlertManager(FakeInsights(), InMemoryMonitor(), clock=lambda: 1.0, sleep=no_wait, settings=settings, mail=AlertMail(settings, box))
    await settings.save_emails(["ana@shop.example"], None, "ana")
    assert "not set up" in (await m.status())["emailProblem"]
    await box.save(FORM, PASSWORD, "ana")
    assert (await m.status())["emailProblem"] is None
    assert (await m.send_test())["email"]["status"] == "sent" and server.sent[0]["To"] == "ana@shop.example"
    await box.switch(False, "ana")
    e = (await m.send_test())["email"]
    assert e["status"] == "failed" and "switched off" in e["error"] and "switched off" in (await m.status())["emailProblem"]


# ---- the daily AI limit ----
async def test_the_daily_limit_is_reported_when_nearly_used_when_used_up_and_when_it_is_over():
    m, _, post, now = manager()
    assert await look(m) == []  # no limit is set
    await m.ledger.settings.put({"dailyTokenLimit": 10_000}, "ana")
    await m.ledger.charge("support", 7_900)
    assert await look(m) == []
    await m.ledger.charge("support", 600)
    assert await look(m) == ["daily-limit-near"] and "85% of today's AI limit" in m.local.events[-1]["detail"]
    await m.ledger.charge("support", 1_500)  # exactly the limit: agents have stopped
    assert await look(m) == ["daily-limit-reached"] and {*m.local.active} == {"daily-limit-near", "daily-limit-reached"}
    now[0] += 7200
    assert await look(m) == []  # said once a day
    await m.ledger.settings.put({"dailyTokenLimit": 20_000}, "ana")
    assert await look(m) == [] and m.local.active == {}
    assert [s for _, s in post.got()] == ["The daily AI limit is nearly used", "The daily AI limit is used up",
                                          "Over: The daily AI limit is nearly used", "Over: The daily AI limit is used up"]


async def test_a_limit_passed_in_one_go_raises_one_alert_and_money_counts_too():
    m, *_ = manager()
    await m.ledger.settings.put({"dailyTokenLimit": 1_000_000, "dailyMoneyLimit": 2.0}, "ana")
    await m.ledger.charge("support", 1_000, 2.5)
    assert await look(m) == ["daily-limit-reached"]


# ---- the rules ----
def change(c, name="error-rate-high", **values):
    return c.put(f"/v1/alerts/rules/{name}", headers=H, json={"on": True, "threshold": 0.1, "windowMinutes": 1440, "minSamples": 3, **values})


def test_an_admin_changes_a_rule_so_a_small_shop_hears_about_it_too():
    m, ins, post, now = manager()
    c, _, audit = api(m)
    ins.err = (0.5, 6)
    assert asyncio.run(look(m)) == []  # six answers are too few for the rule as it comes
    assert change(c).json()["windowMinutes"] == 1440
    assert asyncio.run(look(m)) == ["error-rate-high"] and "in the last 24 hours" in post.sent[0].get_content()
    assert [r["minSamples"] for r in c.get("/v1/alerts", headers=H).json()["rules"]][:2] == [3, 20]
    assert [(e.action, e.target, e.detail["min_samples"]) for e in asyncio.run(audit.list()) if e.action == "alert.rule"] == [("alert.rule", "error-rate-high", 3)]


def test_switching_a_rule_off_ends_its_alert_without_an_email():
    m, ins, post, _ = manager()
    c, *_ = api(m)
    ins.err = (0.5, 80)
    asyncio.run(look(m))
    assert change(c, on=False).status_code == 200
    asyncio.run(look(m))
    assert c.get("/v1/alerts", headers=H).json()["active"] == [] and len(post.sent) == 1


def test_values_that_make_no_sense_are_refused():
    m, *_ = manager()
    c, *_ = api(m)
    assert change(c, threshold=1.5).status_code == 400 and change(c, threshold=0).status_code == 400 and change(c, "nope").status_code == 404
    limit = {"windowMinutes": 1440, "minSamples": 1}
    assert change(c, "daily-limit-near", threshold=0.5, **limit).json()["threshold"] == 0.5
    for name, bad in (("daily-limit-near", {"threshold": 1}), ("daily-limit-reached", {"threshold": 0.9}), ("daily-limit-near", {"threshold": 0.5, "windowMinutes": 60})):
        r = change(c, name, **{**limit, **bad})
        assert r.status_code == 400 and "daily AI limit" in r.json()["error"]["message"]
    assert change(c, "slow-replies", threshold=45).status_code == 200


def test_rules_from_the_settings_file_are_shown_but_not_changed_in_the_app():
    m, *_ = manager(rules=[AlertRule("mine", "error_rate", 0.3)])
    c, *_ = api(m)
    s = c.get("/v1/alerts", headers=H).json()
    assert s["rulesFromFile"] and [r["name"] for r in s["rules"]] == ["mine"]
    r = change(c, "mine")
    assert r.status_code == 409 and "NORTHCX_ALERT_RULES" in r.json()["error"]["message"]


def test_only_an_admin_changes_alerts_and_a_viewer_sees_them():
    m, *_ = manager()
    c, ac, audit = api(m)
    assert c.put("/v1/alerts/emails", headers=H, json={"emails": ["Ben@shop.example", "ben@shop.example"]}).json() == {"emails": ["ben@shop.example"]}
    assert c.put("/v1/alerts/emails", headers=H, json={"emails": ["ben"]}).status_code == 400
    viewer = {"authorization": f"Bearer {asyncio.run(ac.issue('v', 'viewer', 'root'))[1]}"}
    assert c.get("/v1/alerts", headers=viewer).json()["emails"] == ["ben@shop.example"]
    assert c.put("/v1/alerts/emails", headers=viewer, json={"emails": []}).status_code == 403
    assert c.put("/v1/alerts/rules/slow-replies", headers=viewer, json={}).status_code == 403
    assert "ben@" not in str([e.detail for e in asyncio.run(audit.list())])


async def test_a_long_window_is_read_less_often_and_at_once_after_a_change():
    m, ins, _, now = manager()
    rule = (await m.rules())[0]
    await m.settings.save_rule(rule, {"window_minutes": 1440, "min_samples": 3}, "ana")

    def reads():
        n = sum(until - since == 86_400 for since, until, _ in ins.calls)
        ins.calls.clear()
        return n
    await look(m)
    assert reads() == 1
    for _ in range(10):
        now[0] += 60
        await look(m)
    assert reads() == 0
    m.look_again()
    await look(m)
    assert reads() == 1
    now[0] += 1440
    await look(m)
    assert reads() == 1


async def test_settings_of_one_organization_do_not_reach_another():
    from northcx.tenancy import TENANT
    settings = AlertSettings(InMemorySettings())
    await settings.save_emails(["ana@shop.example"], None, "ana")
    token = TENANT.set("globex")
    try:
        assert await settings.emails() == []
    finally:
        TENANT.reset(token)
