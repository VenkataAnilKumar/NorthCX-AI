"""The server and the widget it serves carry one version and one licence."""
import json
import re
from pathlib import Path

from fastapi.testclient import TestClient

from examples.support_agent import support_agent
from northcx import __version__
from northcx.access import AccessControl
from northcx.llm import ScriptedLLM
from northcx.runtime import Runtime
from northcx.server import create_app
from northcx.store import InMemoryStore
from northcx.trace import TraceStore

ROOT = Path(__file__).resolve().parents[1]


def pep440_to_semver(v: str) -> str:
    return re.sub(r"(\d+\.\d+\.\d+)(?:rc(\d+))?", lambda m: m.group(1) + (f"-rc.{m.group(2)}" if m.group(2) else ""), v)


def test_the_server_and_the_widget_have_the_same_version_and_licence():
    py = (ROOT / "pyproject.toml").read_text()
    assert f'version = "{__version__}"' in py and 'license = { text = "Apache-2.0" }' in py
    widget = json.loads((ROOT / "widget" / "package.json").read_text())
    assert widget["version"] == pep440_to_semver(__version__) and widget["license"] == "Apache-2.0"
    assert "Apache License" in (ROOT / "LICENSE").read_text()[:200]


def test_the_version_is_shown_to_signed_in_users_only():
    rt = Runtime(ScriptedLLM([]), InMemoryStore(), TraceStore())
    c = TestClient(create_app(rt, rt.traces, {"support": support_agent()}, access=AccessControl(bootstrap_key="boot" * 10)))
    assert c.get("/health").json() == {"ok": True}                                            # nothing about the version to anonymous callers
    assert c.get("/v1/me", headers={"authorization": "Bearer " + "boot" * 10}).json()["serverVersion"] == __version__
