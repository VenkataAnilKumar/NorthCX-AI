"""Documentation that is generated from, or checked against, the code must not drift."""
import importlib.util
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load(name: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / "scripts" / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_the_route_reference_matches_the_servers_permission_table():
    gen = load("gen_route_reference")
    assert gen.current() == gen.render(), "docs/api-design.md is out of date: run python scripts/gen_route_reference.py"


def test_every_database_table_is_described_in_the_schema_document():
    tables = set()
    for p in (ROOT / "northcx" / "db" / "migrations" / "versions").glob("*.py"):
        tables |= set(re.findall(r'create_table\(\s*"([a-z_]+)"', p.read_text()))
    doc = (ROOT / "docs" / "database-schema.md").read_text()
    assert sorted(t for t in tables if f"`{t}`" not in doc) == []


def test_every_setting_the_code_reads_is_in_the_deployment_guide():
    names = set()
    for p in (ROOT / "northcx").rglob("*.py"):
        names |= set(re.findall(r'["\'](NORTHCX_[A-Z0-9_]+)["\']', p.read_text()))
    guide = (ROOT / "docs" / "deployment-guide.md").read_text()
    assert sorted(n for n in names if not n.endswith("_FILE") and n not in guide) == []


def test_every_setting_the_code_reads_is_in_the_example_environment_file():
    names = set()
    for p in (ROOT / "northcx").rglob("*.py"):
        names |= set(re.findall(r'["\'](NORTHCX_[A-Z0-9_]+)["\']', p.read_text()))
    example = (ROOT / ".env.example").read_text()
    assert sorted(n for n in names if not n.endswith("_FILE") and n not in example) == []


def test_the_generated_api_reference_is_up_to_date():
    gen = load("gen_api_reference")
    for name, text in gen.outputs().items():
        assert (ROOT / "docs" / "api" / name).read_text() == text, f"docs/api/{name} is out of date: run python scripts/gen_api_reference.py"


def test_the_apps_types_of_this_server_are_up_to_date():
    gen = load("gen_app_types")
    assert gen.OUT.read_text() == gen.current(), "packages/types/src/agentServer.ts is out of date: run pnpm agents:types"


def test_every_route_in_the_permission_table_is_in_the_api_reference_with_the_same_permission():
    import json
    import re

    from northcx.server import ROUTE_PERMISSIONS

    schema = json.loads((ROOT / "docs" / "api" / "openapi.json").read_text())
    concrete = [(m.upper(), re.sub(r"\{[^}]+\}", "x1", p), op) for p, ops in schema["paths"].items() for m, op in ops.items()]
    missing = []
    for method, regex, perm in ROUTE_PERMISSIONS:
        hits = [op for m, p, op in concrete if m == method and re.fullmatch(regex, p)]
        if not hits or any(op["x-required-permission"] != perm for op in hits if op["x-required-permission"] is not None):
            missing.append((method, regex))
    assert missing == []
    assert [(m, p) for m, p, op in concrete if not op.get("x-public") and not op["x-required-permission"]] == []  # nothing is served without being classified


def test_the_setup_guide_publishes_what_the_website_chat_calls_and_nothing_that_does_not_exist():
    guide = (ROOT.parents[1] / "docs" / "setup.md").read_text()
    chat = set(re.search(r"^\s*@open path (.+)$", guide, re.M).group(1).split())
    table = {p for cell in re.findall(r"^\| \[.+?\]\(#.+?\) +\| `(.+?)` +\|$", guide, re.M) for p in cell.split()}
    assert chat < table

    routers = "".join(p.read_text() for p in (ROOT / "northcx" / "api" / "routers").glob("*.py"))
    routes = {re.sub(r"\{[^}]+\}", "*", r) for r in re.findall(r'@app\.\w+\("([^"]+)"', routers)}
    assert sorted(p for p in table if p not in routes and p.replace("northcx-widget.js", "*") not in routes) == []

    client = (ROOT / "widget" / "src" / "client.ts").read_text()
    called = {re.sub(r"\$\{[^}]+\}", "*", c).split("?")[0] for c in re.findall(r"`(/v1/[^`]+)`", client)}
    assert called and sorted(called - chat) == []
