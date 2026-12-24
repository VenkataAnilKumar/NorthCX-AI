"""The email channel an admin sets up in the app: saving, the sealed password, reading the mailbox, answering, and the routes."""
import asyncio
import imaplib
import json
import smtplib
import ssl
import time

import pytest
from fastapi.testclient import TestClient

from examples.support_agent import support_agent
from northcx.access import AccessControl
from northcx.audit import InMemoryAudit
from northcx.budget_settings import InMemorySettings
from northcx.channels.email import EmailChannel, EmailConfig, InMemoryEmailRepo
from northcx.channels.mailbox import KEEP_TRYING, MAX_WAITING, SECRET, STATE, Mailbox, MailboxError, MailServer, _explain
from northcx.llm import ScriptedLLM, text
from northcx.outbox import Outbox
from northcx.residency import build_report, parse_policy, with_flows
from northcx.runtime import Runtime
from northcx.server import create_app
from northcx.store import InMemoryStore
from northcx.tenancy import TENANT
from northcx.trace import TraceStore
from northcx.vault import InMemorySecrets, Vault
from tests.test_email import mail

KEY = "admin-key-for-the-mailbox-tests-000"
PASSWORD = "app-pass-1234"
FORM = {"address": "Support@shop.example", "fromName": "The Shop", "agent": "support", "username": "support@shop.example",
        "imapHost": "imap.shop.example", "imapPort": 993, "smtpHost": "smtp.shop.example", "smtpPort": 587}
ADDRESSES = {"imap.shop.example": "93.184.216.34", "smtp.shop.example": "93.184.216.35", "imap.other.example": "93.184.216.36", "mail.internal": "10.0.0.5"}


class Sent:
    def __init__(self, out):
        self.out = out

    async def send(self, msg):
        self.out.append(msg)


class FakeServer(MailServer):
    """A mailbox in memory: numbered messages, and a password it accepts."""

    def __init__(self):
        self.inbox: dict[int, bytes | None] = {1: mail(mid="<old@x>", body="An old question")}
        self.validity, self.password, self.sent, self.logins = 7, PASSWORD, [], 0

    def _check(self, cfg, password):
        self.logins += 1
        if password != self.password:
            raise MailboxError(400, f"{cfg['imapHost']} refused the user name or password.")

    async def start(self, cfg, password):
        self._check(cfg, password)
        return self.validity, max(self.inbox, default=0) + 1

    async def new(self, cfg, password, state):
        self._check(cfg, password)
        uids = [u for u, _ in state["waiting"]] + sorted(u for u in self.inbox if u > state["last"])
        return self.validity, max(self.inbox, default=0) + 1, [(u, self.inbox.get(u)) for u in uids] if state["validity"] == self.validity else []

    async def check_sending(self, cfg, password):
        self._check(cfg, password)

    def sender(self, cfg, password):
        return Sent(self.sent)

    def arrives(self, **parts):
        uid = max(self.inbox) + 1
        self.inbox[uid] = mail(**{"mid": f"<m{uid}@x>", **parts})
        return uid


async def lookup(host, port):
    if host not in ADDRESSES:
        raise OSError("not found")
    return [ADDRESSES[host]]


def world(*answers, master="m" * 40, private=frozenset(), policy=None):
    server = FakeServer()
    box = Mailbox(InMemorySettings(), Vault(InMemorySecrets(), master), InMemoryEmailRepo(), set(private), policy, server, lookup)
    rt = Runtime(ScriptedLLM([text(a) for a in answers]), InMemoryStore(), TraceStore(), outbox=Outbox(notifier=box))
    rt.mailbox, box.runtime, box.agents = box, rt, {"support": support_agent()}
    return box, server, rt


def reply_text(msg):
    return msg.get_body(preferencelist=("plain",)).get_content()


async def refused(call):
    with pytest.raises(MailboxError) as e:
        await call
    return e.value


# ---- setting it up ----
async def test_saving_signs_in_first_and_keeps_the_password_sealed():
    box, server, _ = world()
    cfg = await box.save(FORM, PASSWORD, "ana")
    assert cfg["address"] == "support@shop.example" and cfg["enabled"] and cfg["savedBy"] == "ana"
    assert server.logins == 2                                                                         # the reading side and the sending side
    assert PASSWORD not in repr(box.settings._items) and PASSWORD not in repr(vars(box.vault.repo))
    assert await box.vault.get("default", SECRET) == PASSWORD


async def test_settings_that_do_not_work_are_not_saved():
    box, server, _ = world()
    assert "refused the user name or password" in str(await refused(box.save(FORM, "wrong", "ana")))
    assert await box.get() is None and await box.vault.get("default", SECRET) is None


@pytest.mark.parametrize("change, says", [
    ({"address": "support"}, "full email address"),
    ({"fromName": "Shop\r\nBcc: x@y.example"}, "one line"),
    ({"username": "a\r\nLOGOUT"}, "user name"),
    ({"imapHost": "https://imap.shop.example"}, "not a server name"),
    ({"imapHost": "nowhere.example"}, "no server called"),
    ({"smtpHost": "mail.internal"}, "private network"),
    ({"agent": "nobody"}, "no live version"),
])
async def test_what_is_wrong_is_said_in_words(change, says):
    box, server, _ = world()
    assert says in str(await refused(box.save({**FORM, **change}, PASSWORD, "ana")))
    assert await box.get() is None and server.logins == 0


async def test_a_private_mail_server_works_once_the_operator_names_it():
    box, _, _ = world(private={"mail.internal"})
    assert (await box.save({**FORM, "smtpHost": "mail.internal"}, PASSWORD, "ana"))["smtpHost"] == "mail.internal"


async def test_the_stored_password_is_never_sent_to_another_server():
    box, server, _ = world()
    await box.save(FORM, PASSWORD, "ana")
    assert (await box.save({**FORM, "fromName": "Shop"}, None, "ben"))["fromName"] == "Shop"             # nothing about the account changed
    before = server.logins
    for change in ({"imapHost": "imap.other.example"}, {"username": "x"}, {"smtpPort": 25}):
        assert "Enter the password" in str(await refused(box.save({**FORM, **change}, None, "ben")))
    assert server.logins == before


async def test_without_a_master_key_or_for_another_organization_nothing_can_be_set_up():
    box, _, _ = world(master=None)
    e = await refused(box.save(FORM, PASSWORD, "ana"))
    assert e.status == 501 and "NORTHCX_MASTER_KEY" in str(e)
    box, _, _ = world()
    token = TENANT.set("globex")
    try:
        assert (await refused(box.save(FORM, PASSWORD, "ana"))).status == 501
    finally:
        TENANT.reset(token)


async def test_a_strict_residency_file_refuses_a_server_elsewhere():
    policy = parse_policy("region: eu\nallowed_regions: [eu]\nstrict: true\nhosts:\n- {match: imap.shop.example, region: eu}\n- {match: smtp.shop.example, region: us}\n")
    box, _, _ = world(policy=policy)
    assert "data location rules" in str(await refused(box.save(FORM, PASSWORD, "ana")))


def test_each_way_a_mail_server_can_fail_says_what_to_check():
    said = {k: str(_explain("imap.shop.example", 993, e)) for k, e in {
        "password": smtplib.SMTPAuthenticationError(535, b"no"), "certificate": ssl.SSLCertVerificationError("mismatch"), "safe": ssl.SSLError("wrong version"),
        "answer": TimeoutError(), "accept": imaplib.IMAP4.abort("gone")}.items()}
    assert "app password" in said["password"] and "certificate" in said["certificate"] and "safe connection" in said["safe"]
    assert "did not answer" in said["answer"] and "did not accept" in said["accept"]


# ---- answering ----
async def test_new_mail_is_answered_in_its_thread_and_old_mail_is_left_alone():
    box, server, rt = world("It ships today.", "You are welcome.")
    await box.save(FORM, PASSWORD, "ana")
    await box.tick()
    assert server.sent == []                                                                          # the old question was there before
    server.arrives(mid="<q1@x>", body="Where is order 1042?")
    await box.tick()
    await box.tick()                                                                                  # the same message is not answered twice
    assert len(server.sent) == 1
    first = server.sent[0]
    assert (first["To"], first["In-Reply-To"], first["Subject"]) == ("jane@example.com", "<q1@x>", "Re: Where is my order")
    assert "support@shop.example" in first["From"] and "It ships today." in reply_text(first)
    server.arrives(mid="<q2@x>", body="Thanks!", in_reply_to=str(first["Message-ID"]))
    await box.tick()
    assert len(box.repo.sessions) == 1 and server.sent[1]["In-Reply-To"] == "<q2@x>"


async def test_a_change_works_on_the_next_look_and_switching_off_is_immediate():
    box, server, _ = world("one", "two")
    await box.save(FORM, PASSWORD, "ana")
    await box.save({**FORM, "fromName": "Northwind Shop"}, None, "ana")
    server.arrives()
    await box.tick()
    assert "Northwind Shop" in server.sent[0]["From"]
    await box.switch(False, "ana")
    server.arrives(body="While it was off")
    await box.tick()
    await box.switch(True, "ana")
    await box.tick()
    assert len(server.sent) == 1                                                                      # what arrived while it was off stays with people
    server.arrives(body="On again")
    await box.tick()
    assert "two" in reply_text(server.sent[1])


async def test_switching_off_stops_the_rest_of_a_batch():
    box, server, rt = world("one", "two")
    await box.save(FORM, PASSWORD, "ana")
    server.arrives(frm="a@x.example"), server.arrives(frm="b@x.example")
    run = rt.run

    async def off_meanwhile(*a, **k):
        out = await run(*a, **k)
        await box.switch(False, "ana")
        return out
    rt.run = off_meanwhile
    await box.tick()
    assert len(box.repo.sessions) == 1


async def test_a_message_that_fails_waits_while_newer_ones_are_answered():
    box, server, rt = world("one", "two")
    await box.save(FORM, PASSWORD, "ana")
    server.arrives(frm="a@x.example", body="fails")
    server.arrives(frm="b@x.example", body="works")
    run, broken = rt.run, [True]

    async def sometimes(agent, sid, message, *a, **k):
        if broken[0] and "fails" in message:
            raise RuntimeError("the database is away")
        return await run(agent, sid, message, *a, **k)
    rt.run = sometimes
    await box.tick()
    state = await box.state()
    assert [m["To"] for m in server.sent] == ["b@x.example"] and [u for u, _ in state["waiting"]] == [2] and state["last"] == 3
    broken[0] = False
    await box.tick()
    assert [m["To"] for m in server.sent] == ["b@x.example", "a@x.example"] and (await box.state())["waiting"] == []


async def test_after_a_day_a_message_is_given_up_and_counted():
    box, server, rt = world()
    await box.save(FORM, PASSWORD, "ana")
    uid = server.arrives()

    async def broken(*a, **k):
        raise RuntimeError("no")
    rt.run = broken
    await box.settings.put(STATE, {**await box.state(), "last": uid, "waiting": [[uid, time.time() - KEEP_TRYING - 1]]}, "test")
    await box.tick()
    state = await box.state()
    assert state["waiting"] == [] and state["skipped"] == 1


async def test_a_message_too_large_to_read_is_counted_and_the_next_one_answered():
    box, server, _ = world("fine")
    await box.save(FORM, PASSWORD, "ana")
    server.inbox[2] = None
    server.arrives()
    await box.tick()
    assert (await box.state())["skipped"] == 1 and len(server.sent) == 1


async def test_a_problem_is_shown_until_it_is_gone():
    box, server, _ = world("fine")
    await box.save(FORM, PASSWORD, "ana")
    server.password = "changed"
    server.arrives()
    await box.tick()
    assert "refused" in (await box.state())["problem"]
    server.password = PASSWORD
    await box.tick()
    assert (await box.state())["problem"] is None and len(server.sent) == 1


async def test_a_rebuilt_mailbox_is_read_from_now_on_and_says_so():
    box, server, _ = world("fine")
    await box.save(FORM, PASSWORD, "ana")
    server.validity, server.inbox = 8, {1: mail(mid="<old@x>"), 2: mail(mid="<older@x>")}
    await box.tick()
    assert server.sent == [] and "rebuilt" in (await box.state())["notice"]
    server.arrives()
    await box.tick()
    assert len(server.sent) == 1 and "rebuilt" in (await box.state())["notice"]                      # it stays until someone looked


async def test_a_changed_master_key_asks_for_the_password_again():
    box, _, _ = world()
    await box.save(FORM, PASSWORD, "ana")
    box.vault = Vault(box.vault.repo, "n" * 40)
    await box.tick()
    assert "NORTHCX_MASTER_KEY changed" in (await box.state())["problem"]


async def test_a_reply_waits_in_the_outbox_while_email_is_off():
    box, server, rt = world("fine")
    await box.save(FORM, PASSWORD, "ana")
    server.arrives()
    await box.tick()
    session = next(iter(box.repo.sessions))
    await box.switch(False, "ana")
    await rt.outbox.publish(session, "email_reply", {"reply": "Later", "status": "completed", "inReplyTo": "<m2@x>"})
    assert len(await rt.outbox.repo.undelivered()) == 1 and len(server.sent) == 1
    await rt.outbox.publish("web-1", "approval_result", {"reply": "x"})                               # other channels are not its business
    assert len(await rt.outbox.repo.undelivered()) == 1


async def test_the_location_report_names_both_mail_servers():
    box, _, _ = world()
    assert await box.flows() == []
    await box.save(FORM, PASSWORD, "ana")
    policy = parse_policy("region: eu\nallowed_regions: [eu]\nhosts:\n- {match: imap.shop.example, region: eu}\n")
    box.policy = policy
    report = with_flows(build_report({}, policy), await box.flows(), policy)
    assert [(f["host"], f["status"]) for f in report["flows"]] == [("imap.shop.example", "ok"), ("smtp.shop.example", "unmapped")]
    assert not report["compliant"] and "smtp.shop.example" in report["problems"][0]


# ---- the routes ----
def api(box, rt, **more):
    audit = InMemoryAudit()
    ac = AccessControl(bootstrap_key=KEY)
    client = TestClient(create_app(rt, rt.traces, {"support": support_agent()}, access=ac, audit=audit, **more))
    client.headers["authorization"] = f"Bearer {KEY}"
    return client, audit


def test_an_admin_sets_email_up_and_no_answer_or_audit_entry_holds_the_password():
    box, server, rt = world()
    client, audit = api(box, rt)
    with client:
        assert client.get("/v1/channels/email").json()["settings"] is None
        said = [client.put("/v1/channels/email", json={**FORM, "password": "wrong-pass"})]
        assert said[0].status_code == 400
        said += [client.put("/v1/channels/email", json={**FORM, "password": PASSWORD}), client.post("/v1/channels/email/test", json={"to": "me@shop.example"}),
                 client.get("/v1/channels/email"), client.get("/v1/channels")]
        assert [r.status_code for r in said[1:]] == [200] * 4 and server.sent[0]["To"] == "me@shop.example"
        row = next(c for c in said[-1].json()["channels"] if c["id"] == "email")
        assert row["source"] == "app" and row["enabled"] and row["agents"] == ["support"] and row["address"] == "support@shop.example"
        said += [client.post("/v1/channels/email/enabled", json={"enabled": False}), client.delete("/v1/channels/email")]
        assert client.delete("/v1/channels/email").status_code == 404
        entries = client.get("/v1/audit?limit=50")
    done = [(e["action"], e["outcome"]) for e in entries.json()["entries"] if e["action"].startswith("channel.")]
    assert done == [("channel.remove", "success"), ("channel.disable", "success"), ("channel.test", "success"), ("channel.save", "success"), ("channel.save", "failed")]
    for r in [*said, entries]:
        assert PASSWORD not in r.text and "wrong-pass" not in r.text


def test_only_an_admin_sees_and_changes_channels():
    box, _, rt = world()
    client, _ = api(box, rt)
    with client:
        for role in ("viewer", "reviewer", "developer", "release_manager"):
            key = client.post("/v1/keys", json={"name": role, "role": role}).json()["key"]
            as_role = {"authorization": f"Bearer {key}"}
            assert client.get("/v1/channels", headers=as_role).status_code == 403
            assert client.get("/v1/channels/email", headers=as_role).status_code == 403
            assert client.put("/v1/channels/email", json={**FORM, "password": PASSWORD}, headers=as_role).status_code == 403


def test_email_from_the_settings_file_is_listed_and_cannot_be_changed_here():
    rt = Runtime(ScriptedLLM([]), InMemoryStore(), TraceStore())
    channel = EmailChannel(rt, {"support": support_agent()}, InMemoryEmailRepo(), EmailConfig("help@shop.example", "support"))
    client, _ = api(None, rt, email=channel)
    with client:
        row = next(c for c in client.get("/v1/channels").json()["channels"] if c["id"] == "email")
        assert row["source"] == "settings" and row["enabled"] and row["address"] == "help@shop.example"
        r = client.put("/v1/channels/email", json={**FORM, "password": PASSWORD})
        assert r.status_code == 409 and "settings file" in r.json()["error"]["message"]


def test_tries_are_limited():
    box, _, rt = world()
    client, _ = api(box, rt)
    with client:
        codes = [client.put("/v1/channels/email", json={**FORM, "password": f"guess-{i}"}).status_code for i in range(13)]
    assert codes[:12] == [400] * 12 and codes[12] == 429


async def test_no_new_mail_is_taken_while_very_many_wait():
    class Conn:
        asked = []

        def __enter__(self): return self
        def __exit__(self, *a): return None
        def status(self, *a): return "OK", [b"INBOX (UIDVALIDITY 7 UIDNEXT 500)"]
        def select(self, *a, **k): return "OK", []

        def uid(self, command, *a):
            self.asked.append((command, *a))
            if command == "SEARCH":
                return "OK", [b"200 201"]
            return "OK", [(b"1 (UID 1 BODY[] {2}", b"hi"), b")"] if "BODY" in a[1] else [b"1 (UID 1 RFC822.SIZE 2)"]
    server = MailServer()
    server._open = lambda cfg, password: Conn()
    state = {"validity": 7, "last": 199, "waiting": [[u, 0.0] for u in range(MAX_WAITING)]}
    assert [u for u, _ in server._new({}, "", state)[2]] == list(range(10))
    assert not any(c[0] == "SEARCH" for c in Conn.asked)
    assert server._new({}, "", {**state, "waiting": []})[2] == [(200, b"hi"), (201, b"hi")]
    assert server._new({}, "", {**state, "last": 201, "waiting": []})[2] == []                        # "202:*" still names 201
