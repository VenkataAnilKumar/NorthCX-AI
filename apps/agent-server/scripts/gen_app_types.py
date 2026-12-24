"""Writes (or checks) the web app's types of what this server sends and takes: packages/types/src/agentServer.ts.

They come from docs/api/openapi.json, for the routes listed in ROUTES. A field renamed or removed here therefore fails the
app's type check. Run scripts/gen_api_reference.py first.
    python scripts/gen_app_types.py            # rewrite the file
    python scripts/gen_app_types.py --check    # exit 1 if it is out of date
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OPENAPI = ROOT / "docs" / "api" / "openapi.json"
OUT = ROOT.parent.parent / "packages" / "types" / "src" / "agentServer.ts"

# The routes whose types the app takes from here. The app writes the rest by hand, in packages/types/src/northcx.ts.
ROUTES = (
    "GET /v1/me",
    "GET /v1/keys",
    "GET /v1/approvals",
    "POST /v1/approvals/{approval_id}/decision",
    "POST /v1/approvals/{approval_id}/settle",
    "GET /v1/handoffs",
    "POST /v1/handoffs/{handoff_id}/reply",
    "POST /v1/handoffs/{handoff_id}/resolve",
    "GET /v1/conversations/search",
    "GET /v1/sessions/{session_id}/transcript",
    "PUT /v1/sessions/{session_id}/tags/{tag}",
    "DELETE /v1/sessions/{session_id}/tags/{tag}",
    "DELETE /v1/privacy/sessions/{session_id}",
    "GET /v1/insights/overview",
    "GET /v1/catalog",
    "GET /v1/agents",
    "GET /v1/agents/{agent_id}/live",
    "GET /v1/agents/{agent_id}/versions",
    "POST /v1/agents/{agent_id}/versions",
    "GET /v1/agents/{agent_id}/versions/{number}",
    "GET /v1/agents/{agent_id}/versions/{number}/checklist",
    "POST /v1/agents/{agent_id}/releases",
    "POST /v1/agents/{agent_id}/rollback",
    "POST /v1/agents/{agent_id}/try",
    "GET /v1/release-requests",
    "POST /v1/release-requests/{request_id}/approve",
    "POST /v1/release-requests/{request_id}/reject",
    "POST /v1/release-requests/{request_id}/cancel",
)


def refs(node) -> list[str]:
    if isinstance(node, list):
        return [n for x in node for n in refs(x)]
    if isinstance(node, dict):
        return ([node["$ref"].rsplit("/", 1)[-1]] if "$ref" in node else []) + [n for v in node.values() for n in refs(v)]
    return []


def ts_type(node: dict) -> str:
    if "$ref" in node:
        return node["$ref"].rsplit("/", 1)[-1]
    if "enum" in node:
        return " | ".join(f"'{v}'" for v in sorted(node["enum"]))
    if "anyOf" in node:
        return " | ".join(ts_type(n) for n in node["anyOf"])
    kind = node.get("type")
    if kind == "array":
        item = ts_type(node.get("items", {}))
        return f"({item})[]" if " | " in item else f"{item}[]"
    if kind == "object":
        extra = node.get("additionalProperties")
        return f"Record<string, {ts_type(extra) if isinstance(extra, dict) else 'unknown'}>"
    if kind is None and not node.keys() - {"title", "description", "default"}:
        return "unknown"
    return {"string": "string", "integer": "number", "number": "number", "boolean": "boolean", "null": "null"}[kind]


def comment(text: str | None, indent: str = "") -> str:
    return f"{indent}/** {' '.join(text.split())} */\n" if text else ""


def interface(name: str, schema: dict) -> str:
    required = set(schema.get("required", []))
    fields = "".join(comment(p.get("description"), "  ") + f"  {key}{'' if key in required else '?'}: {ts_type(p)};\n" for key, p in sorted(schema.get("properties", {}).items()))
    return comment(schema.get("description")) + f"export interface {name} {{\n{fields}}}\n"


def render(openapi: dict) -> str:
    schemas = openapi["components"]["schemas"]
    todo: list[str] = []
    for route in ROUTES:
        method, path = route.split(" ")
        op = openapi["paths"][path][method.lower()]
        answers = [r for code, r in op["responses"].items() if code.startswith("2")]
        found = refs(answers)
        if not found:
            raise SystemExit(f"{route} does not describe its answer: give it a model in northcx/api/responses.py or agent_responses.py")
        todo += found + refs(op.get("requestBody", {}))
    names: set[str] = set()
    while todo:
        name = todo.pop()
        if name not in names:
            names.add(name)
            todo += refs(schemas[name])
    assert all(re.fullmatch(r"[A-Za-z]\w*", n) for n in names), names
    head = ("/**\n * What the agent server sends and takes. Written by apps/agent-server/scripts/gen_app_types.py from the\n"
            " * server's own description of its routes: change it there, then run `pnpm agents:types`.\n */\n")
    return head + "\n" + "\n".join(interface(n, schemas[n]) for n in sorted(names))


def current() -> str:
    return render(json.loads(OPENAPI.read_text()))


if __name__ == "__main__":
    if "--check" not in sys.argv:
        OUT.write_text(current())
    elif not OUT.exists() or OUT.read_text() != current():
        sys.exit(f"{OUT.relative_to(ROOT.parent.parent)} is out of date: run pnpm agents:types")
