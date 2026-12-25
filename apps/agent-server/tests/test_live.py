"""Live updates: a change made anywhere reaches the people who may see it at once, over a real connection to a running server."""
import asyncio
import json
import time
from contextlib import asynccontextmanager

import httpx
import pytest
import uvicorn
from fastapi.testclient import TestClient
from sqlalchemy import text

from northcx import live as live_module
from northcx.access import AccessControl
from northcx.bootstrap import Server
from northcx.db import PgApprovalStore, PgKeys
from northcx.live import LiveUpdates
from northcx.llm import ScriptedLLM
from northcx.runtime import Runtime
from northcx.server import create_app
from northcx.store import InMemoryStore
from northcx.tenancy import TENANT
from northcx.trace import TraceStore

ADMIN = "live-admin-key"


def approval(**kw):
    return dict(trace_id="t", session_id="s", tool="issue_refund", input={"amount": 5}, reason="r", agent_id="support", **kw)


class Running:
    def __init__(self, access, live, server, base):
        self.access, self.live, self.server, self.base = access, live, server, base

    async def key(self, role):
        return (await self.access.issue(f"Ana {role}", role, "test"))[1]

    @asynccontextmanager
    async def listening(self, token):
        """The events one person gets, as a queue; None once the server has ended the connection."""
        got: asyncio.Queue = asyncio.Queue()

        async def read():
            async with httpx.AsyncClient(timeout=10, trust_env=False) as c:
                async with c.stream("GET", f"{self.base}/v1/live", headers={"Authorization": f"Bearer {token}"}) as r:
                    assert r.status_code == 200 and r.headers["content-type"].startswith("text/event-stream")
                    async for line in r.aiter_lines():
                        if line.startswith("event: ready"):
                            got.put_nowait("ready")
                        elif line.startswith("data: ") and "lists" in line:
                            got.put_nowait(json.loads(line[6:])["lists"])
            got.put_nowait(None)

        task = asyncio.create_task(read())
        try:
            assert await asyncio.wait_for(got.get(), 5) == "ready"
            yield got
        finally:
            task.cancel()


@asynccontextmanager
async def running(engine):
    runtime = Runtime(ScriptedLLM([]), InMemoryStore(), TraceStore())
    runtime.live = LiveUpdates(engine)
    access = AccessControl(PgKeys(engine), bootstrap_key=ADMIN)
    server = Server(uvicorn.Config(create_app(runtime, TraceStore(), {}, access=access), host="127.0.0.1", port=0, log_level="warning"), runtime.live)
    task = asyncio.create_task(server.serve())
    try:
        while not server.started:
            assert not task.done()
            await asyncio.sleep(0.02)
        await until_listening(engine)
        yield Running(access, runtime.live, server, f"http://127.0.0.1:{server.servers[0].sockets[0].getsockname()[1]}")
    finally:
        server.should_exit = True
        await asyncio.wait_for(task, 5)


async def listeners(engine, end=False):
    call = "pg_terminate_backend(pid)" if end else "pid"
    async with engine.connect() as c:
        return (await c.execute(text(f"select {call} from pg_stat_activity where datname = current_database() and query in ('LISTEN \"northcx_changed\"', 'LISTEN northcx_changed', 'select 1') "
                                     "and pid <> pg_backend_pid() and state = 'idle'"))).all()


async def until_listening(engine):
    for _ in range(250):
        if await listeners(engine):
            return
        await asyncio.sleep(0.02)
    raise AssertionError("the server never started to listen")


async def quiet(got, seconds=0.8):
    with pytest.raises(asyncio.TimeoutError):
        await asyncio.wait_for(got.get(), seconds)


async def test_a_new_approval_and_its_decision_are_announced_within_a_second(engine):
    store = PgApprovalStore(engine)  # not the server's own store: as another copy of the server, or a background job, would write it
    async with running(engine) as r, r.listening(await r.key("reviewer")) as got:
        began = time.monotonic()
        a = await store.add(**approval())
        assert await asyncio.wait_for(got.get(), 5) == ["approvals"]
        assert time.monotonic() - began < 1
        began = time.monotonic()
        await store.decide(a.id, True, "Ben")
        assert await asyncio.wait_for(got.get(), 5) == ["approvals"]
        assert time.monotonic() - began < 1


async def test_changes_close_together_are_announced_together(engine):
    store = PgApprovalStore(engine)
    async with running(engine) as r, r.listening(await r.key("reviewer")) as got:
        await store.add(**approval())
        assert await asyncio.wait_for(got.get(), 5) == ["approvals"]
        for _ in range(10):
            await store.add(**approval())
        assert await asyncio.wait_for(got.get(), 5) == ["approvals"]
        await quiet(got)


async def test_only_lists_the_key_may_read_are_named(engine):
    async def write(s, draft_id):
        await s.execute(text("insert into shadow_drafts (id, session_id, agent_id, trace_id, customer_message, draft, state, reasons, created_at) "
                             "values (:i, 's', 'support', 't', 'private words', 'd', 'pending', '[]', 1)"), {"i": draft_id})
    async with running(engine) as r, r.listening(await r.key("reviewer")) as may, r.listening(await r.key("viewer")) as may_not:
        async with engine.begin() as s:
            await write(s, "d1")
        assert await asyncio.wait_for(may.get(), 5) == ["drafts"]
        await quiet(may_not)


async def test_another_company_is_not_told(engine):
    async with running(engine) as r, r.listening(await r.key("reviewer")) as got:
        token = TENANT.set("acme")
        try:
            await PgApprovalStore(engine).add(**approval())
        finally:
            TENANT.reset(token)
        await quiet(got)
        await PgApprovalStore(engine).add(**approval())
        assert await asyncio.wait_for(got.get(), 5) == ["approvals"]


async def test_a_revoked_key_loses_its_connection(engine, monkeypatch):
    monkeypatch.setattr(live_module, "CHECK_SECONDS", 0.3)
    async with running(engine) as r:
        key, token = await r.access.issue("Ana", "reviewer", "test")
        async with r.listening(token) as got:
            await quiet(got)
            await r.access.keys.revoke(key.key_id, "Ben")
            assert await asyncio.wait_for(got.get(), 3) is None


async def test_the_server_stops_at_once_with_someone_connected(engine):
    async with running(engine) as r, r.listening(await r.key("reviewer")) as got:
        began = time.monotonic()
        r.server.should_exit = True
        assert await asyncio.wait_for(got.get(), 3) is None
        assert time.monotonic() - began < 2


async def test_a_lost_database_connection_comes_back_and_everything_is_asked_for_again(engine, monkeypatch):
    monkeypatch.setattr(live_module, "CHECK_SECONDS", 0.3)
    async with running(engine) as r, r.listening(await r.key("reviewer")) as got:
        assert await listeners(engine, end=True)
        assert await asyncio.wait_for(got.get(), 8) == ["approvals", "drafts", "handoffs"]
        await PgApprovalStore(engine).add(**approval())
        assert await asyncio.wait_for(got.get(), 5) == ["approvals"]


def test_without_postgres_the_app_is_told_to_ask():
    c = TestClient(create_app(Runtime(ScriptedLLM([]), InMemoryStore(), TraceStore()), TraceStore(), {}, api_key=ADMIN))
    r = c.get("/v1/live", headers={"Authorization": f"Bearer {ADMIN}"})
    assert r.status_code == 501 and r.json()["error"]["code"] == "not_configured"
    assert c.get("/v1/live").status_code == 401
