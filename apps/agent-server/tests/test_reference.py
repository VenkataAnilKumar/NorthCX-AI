"""One number for each request: in the answer, in every log line the request causes, and in the answer to a failure nobody expected."""
import logging
import logging.config
import re

import pytest
from fastapi.testclient import TestClient

from northcx.access import AccessControl
from northcx.llm import ScriptedLLM
from northcx.reference import REFERENCE, log_config
from northcx.runtime import Runtime
from northcx.server import create_app
from northcx.store import InMemoryStore
from northcx.trace import TraceStore

KEY = {"authorization": "Bearer " + "k" * 32}


@pytest.fixture
def client():
    traces = TraceStore()
    app = create_app(Runtime(ScriptedLLM([]), InMemoryStore(), traces), traces, {}, access=AccessControl(bootstrap_key="k" * 32))

    @app.get("/broken")
    async def broken():
        logging.getLogger("northcx.shop").warning("about to fail")
        raise RuntimeError("the reason, for the log only")

    @app.get("/warns")
    async def warns():
        logging.getLogger("northcx.shop").warning("the shop is slow")
        return {}
    return TestClient(app)


@pytest.fixture
def logged():
    """What the running server writes, with its own log settings."""
    names = ("northcx", "uvicorn", "uvicorn.error", "uvicorn.access")
    before = {n: (logging.getLogger(n).handlers[:], logging.getLogger(n).propagate, logging.getLogger(n).level) for n in names}
    config = log_config()
    import io
    out = io.StringIO()
    for handler in config["handlers"].values():
        handler["stream"] = out
    logging.config.dictConfig(config)
    yield out.getvalue
    for n, (handlers, propagate, level) in before.items():
        logger = logging.getLogger(n)
        logger.handlers, logger.propagate = handlers, propagate
        logger.setLevel(level)


def test_the_callers_number_comes_back_and_without_one_there_is_a_new_one(client):
    assert client.get("/v1/me", headers={**KEY, "x-request-id": "3f9a1c2b4d5e"}).headers["x-request-id"] == "3f9a1c2b4d5e"
    made = [client.get("/v1/me", headers=KEY).headers["x-request-id"] for _ in range(2)]
    assert made[0] != made[1] and all(re.fullmatch(r"[0-9a-f]{12}", m) for m in made)


def test_a_refused_request_has_a_number_too(client):
    r = client.get("/v1/me", headers={"x-request-id": "3f9a1c2b4d5e"})
    assert r.status_code == 401 and r.headers["x-request-id"] == "3f9a1c2b4d5e"


@pytest.mark.parametrize("given", ["short", "x" * 65, "3f9a1c2b ERROR forged", "3f9a1c2b%0aforged", "<b>3f9a1c2b</b>"])
def test_what_could_disguise_a_log_line_is_not_taken_over(client, given):
    assert re.fullmatch(r"[0-9a-f]{12}", client.get("/v1/me", headers={**KEY, "x-request-id": given}).headers["x-request-id"])


def test_an_unexpected_failure_says_nothing_of_the_reason_and_the_log_has_both(client, logged):
    r = client.get("/broken", headers={"x-request-id": "3f9a1c2b4d5e"})
    assert r.status_code == 500 and r.headers["x-request-id"] == "3f9a1c2b4d5e" and r.headers["content-type"] == "application/json"
    assert r.json()["error"]["code"] == "internal" and "reason" not in r.text
    lines = logged()
    assert re.search(r"WARNING:.* \[3f9a1c2b4d5e\] about to fail", lines)
    assert re.search(r"ERROR:.* \[3f9a1c2b4d5e\] GET /broken failed", lines) and "the reason, for the log only" in lines


def test_each_request_logs_its_own_number_and_nothing_else_has_one(client, logged):
    for number in ("aaaaaaaaaaaa", "bbbbbbbbbbbb"):
        client.get("/warns", headers={"x-request-id": number})
    logging.getLogger("northcx.mailbox").warning("a job outside any request")
    lines = logged().splitlines()
    assert [line.split("WARNING:")[1].strip() for line in lines] == ["[aaaaaaaaaaaa] the shop is slow", "[bbbbbbbbbbbb] the shop is slow", "a job outside any request"]
    assert REFERENCE.get() is None
