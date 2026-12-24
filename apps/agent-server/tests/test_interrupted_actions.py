"""An approved action cut off by a stopped server: with a real server that is killed, over HTTP, and in the background job."""
import json
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request

from fastapi.testclient import TestClient

from examples.support_agent import support_agent
from northcx.api import background
from northcx.approval_flow import ApprovalFlow
from northcx.approvals import Approval
from northcx.audit import InMemoryAudit
from northcx.db import PgApprovalStore, PgTraceStore
from northcx.demo import DemoLLM
from northcx.llm import ScriptedLLM, text, tool_call
from northcx.runtime import Runtime
from northcx.server import create_app
from northcx.store import InMemoryStore
from northcx.trace import TraceStore
from tests.test_multi_replica import BACKEND, _env, _free_port, _get

SETTLE = {"happened": True, "note": "Paid at 10:42"}


def _until(check, what: str, seconds: float = 60):
    deadline = time.time() + seconds
    while True:
        try:
            if (found := check()):
                return found
        except (OSError, urllib.error.URLError):
            pass
        assert time.time() < deadline, f"timed out: {what}"
        time.sleep(0.2)


async def test_a_server_killed_during_a_refund_leaves_one_item_to_check_and_never_refunds_twice(db_url, engine, tmp_path):
    log, output = tmp_path / "refunds", (tmp_path / "server.log").open("w")
    port, procs = _free_port(), []
    env = _env(port, "all", db_url.replace("+asyncpg", ""), {"NORTHCX_REGISTRY": "tests.slow_refund:registry", "SLOW_REFUND_LOG": str(log)})

    def start():
        procs.append(subprocess.Popen([sys.executable, "-m", "northcx"], env=env, cwd=BACKEND, stdout=output, stderr=output))
        _until(lambda: urllib.request.urlopen(f"http://127.0.0.1:{port}/ready", timeout=1).status == 200, "server ready")
        return procs[-1]

    def approvals():
        return json.loads(_get(port, "/v1/approvals"))["approvals"]

    def decide(aid):
        try:
            _get(port, f"/v1/approvals/{aid}/decision", "POST", b'{"approved": true}')
        except OSError:  # the connection ends with the server
            pass

    try:
        server = start()
        out = json.loads(_get(port, "/v1/agents/support/chat", "POST", b'{"sessionId":"cut","message":"refund 240 for order 2077"}'))
        assert out["status"] == "needs_approval"
        aid = approvals()[0]["id"]
        asking = threading.Thread(target=decide, args=(aid,))
        asking.start()
        _until(lambda: log.exists() and log.read_text(), "the refund to reach the shop")
        server.kill()
        server.wait(10)
        asking.join(15)

        start()
        assert approvals()[0]["state"] == "executing"  # what the stopped server left behind
        flow = ApprovalFlow(Runtime(ScriptedLLM([]), InMemoryStore(), PgTraceStore(engine), PgApprovalStore(engine)))
        assert await flow.flag_interrupted() == []
        assert [a.id for a in await flow.flag_interrupted(now=time.time() + 601)] == [aid]

        waiting = approvals()
        assert [(a["id"], a["state"], a["result"]) for a in waiting] == [(aid, "interrupted", {"started": True})]
        done = json.loads(_get(port, f"/v1/approvals/{aid}/settle", "POST", json.dumps(SETTLE).encode()))
        assert done["state"] == "executed" and done["result"]["checkNote"] == "Paid at 10:42" and done["resume"]["reply"]
        assert log.read_text().split() == [aid]  # one refund, before the server stopped
        entries = json.loads(_get(port, "/v1/audit?action=approval.settle"))["entries"]
        assert [(e["target"], e["detail"]["happened"]) for e in entries] == [(aid, True)]
    finally:
        for p in procs:
            p.kill()
            p.wait(10)


def held_and_cut_off(llm=None):
    """A server with one approved refund that was cut off."""
    llm = llm or ScriptedLLM([tool_call("issue_refund", {"order_id": "2077", "amount": 240}, "t1"), text("Your refund went through.")])
    traces = TraceStore()
    rt = Runtime(llm, InMemoryStore(), traces)
    c = TestClient(create_app(rt, traces, {"support": support_agent()}))
    c.post("/v1/agents/support/chat", json={"sessionId": "b", "message": "I want a refund of 240 for order 2077"})
    a = next(iter(rt.approvals._items.values()))
    a.state, a.result = "interrupted", {"started": True}
    return c, a.id


def test_checking_an_interrupted_action_over_http():
    c, aid = held_and_cut_off()
    url = f"/v1/approvals/{aid}/settle"
    assert c.post(url, json={"happened": True}).status_code == 400  # what was found has to be written down
    assert c.post(url, json={"happened": True, "note": "  "}).status_code == 400
    assert c.post("/v1/approvals/none/settle", json=SETTLE).status_code == 404
    done = c.post(url, json={**SETTLE, "by": "ana"}).json()
    assert done["state"] == "executed" and done["result"] == {"checkedBy": "ana", "checkNote": "Paid at 10:42"}
    assert done["resume"]["reply"] == "Your refund went through."
    assert c.post(url, json=SETTLE).status_code == 409


def test_the_demo_model_tells_the_customer_what_was_found():
    for happened, reply in ((True, "Your request was approved and completed."),
                            (False, "I'm sorry, the approved action could not be completed. A teammate will follow up.")):
        c, aid = held_and_cut_off(DemoLLM())
        done = c.post(f"/v1/approvals/{aid}/settle", json={"happened": happened, "note": "Looked in the shop"}).json()
        assert done["resume"]["reply"] == reply


async def test_the_background_job_reports_interrupted_actions_in_the_audit_log(monkeypatch):
    class Flow:
        async def flag_interrupted(self):
            return [Approval("t", "s", "issue_refund", {"amount": 240}, "over limit", id="a1", result={"started": True})]

    class Bare:
        exports = inbox = mailbox = None
        outbox = type("O", (), {"notifier": None})()

    jobs = {}
    monkeypatch.setattr(background, "_every", lambda seconds, name, job, *a, **kw: jobs.setdefault(name, job))
    audit = InMemoryAudit()
    background.start_background("all", None, runtime=Bare(), traces=None, flow=Flow(), agents=None, approval_ttl_seconds=None, alerts=None, privacy=None,
                                audit=audit, retention_days=None, kb=None, crawl_scheduler=None)
    await jobs["interrupted-actions"]()
    entry = (await audit.list())[0]
    assert (entry.action, entry.target, entry.actor, entry.detail) == ("approval.interrupt", "a1", "system", {"tool": "issue_refund", "started": True})
