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

# The routes the app calls.
ROUTES = (
    "GET /v1/me",
    "POST /v1/people/sign-in",
    "GET /v1/people",
    "PUT /v1/people/{person_id}",
    "POST /v1/people/{person_id}/remove",
    "GET /v1/keys",
    "POST /v1/keys",
    "POST /v1/keys/{key_id}/revoke",
    "GET /v1/channels",
    "GET /v1/channels/email",
    "PUT /v1/channels/email",
    "POST /v1/channels/email/enabled",
    "POST /v1/channels/email/test",
    "DELETE /v1/channels/email",
    "GET /v1/channels/sms",
    "PUT /v1/channels/sms",
    "POST /v1/channels/sms/enabled",
    "DELETE /v1/channels/sms",
    "GET /v1/channels/whatsapp",
    "PUT /v1/channels/whatsapp",
    "POST /v1/channels/whatsapp/enabled",
    "DELETE /v1/channels/whatsapp",
    "GET /v1/connections",
    "POST /v1/connections",
    "PUT /v1/connections/{connection_id}",
    "DELETE /v1/connections/{connection_id}",
    "POST /v1/connections/{connection_id}/review",
    "POST /v1/connections/{connection_id}/approve",
    "GET /v1/shop",
    "PUT /v1/shop",
    "POST /v1/shop/enabled",
    "POST /v1/shop/refund-limit",
    "DELETE /v1/shop",
    "GET /v1/audit",
    "GET /v1/audit/names",
    "GET /v1/audit/verify",
    "GET /v1/approvals",
    "POST /v1/approvals/{approval_id}/decision",
    "POST /v1/approvals/{approval_id}/settle",
    "GET /v1/shadow/drafts",
    "POST /v1/shadow/drafts/{draft_id}/decision",
    "GET /v1/shadow/summary",
    "GET /v1/handoffs",
    "POST /v1/handoffs/{handoff_id}/reply",
    "POST /v1/handoffs/{handoff_id}/resolve",
    "GET /v1/conversations/search",
    "GET /v1/sessions/{session_id}/transcript",
    "PUT /v1/sessions/{session_id}/tags/{tag}",
    "DELETE /v1/sessions/{session_id}/tags/{tag}",
    "DELETE /v1/privacy/sessions/{session_id}",
    "GET /v1/usage",
    "PUT /v1/budgets",
    "DELETE /v1/budgets",
    "GET /v1/models/prices",
    "PUT /v1/models/prices",
    "DELETE /v1/models/prices",
    "GET /v1/alerts",
    "PUT /v1/alerts/rules/{name}",
    "PUT /v1/alerts/emails",
    "POST /v1/alerts/test",
    "GET /v1/insights/overview",
    "GET /v1/insights/timeseries",
    "GET /v1/insights/gaps",
    "GET /v1/insights/review-quality",
    "GET /v1/reviews/queue",
    "PUT /v1/sessions/{session_id}/review",
    "GET /v1/quality/rubric",
    "PUT /v1/quality/rubric",
    "DELETE /v1/quality/rubric",
    "GET /v1/quality/scorecards",
    "GET /v1/quality/calibration",
    "POST /v1/quality/judge",
    "GET /v1/quality/coaching",
    "POST /v1/quality/coaching",
    "DELETE /v1/quality/coaching/{note_id}",
    "GET /v1/customers/settings",
    "PUT /v1/customers/settings",
    "POST /v1/customers/lookup",
    "POST /v1/customers/find",
    "POST /v1/customers/reveal",
    "POST /v1/customers/notes",
    "POST /v1/customers/notes/{note_id}/delete",
    "POST /v1/customers/facts/{fact_id}/remove",
    "POST /v1/privacy/export",
    "POST /v1/privacy/erase",
    "GET /v1/knowledge/sources",
    "POST /v1/knowledge/sources",
    "PUT /v1/knowledge/sources/{source_id}",
    "DELETE /v1/knowledge/sources/{source_id}",
    "POST /v1/knowledge/sources/{source_id}/import",
    "POST /v1/knowledge/sources/{source_id}/crawl",
    "POST /v1/knowledge/sources/{source_id}/schedule",
    "GET /v1/knowledge/documents",
    "GET /v1/knowledge/sources/{source_id}/documents/{external_id}",
    "PUT /v1/knowledge/sources/{source_id}/documents/{external_id}",
    "DELETE /v1/knowledge/sources/{source_id}/documents/{external_id}",
    "GET /v1/knowledge/search",
    "GET /v1/knowledge/index",
    "GET /v1/knowledge/crawls",
    "GET /v1/knowledge/schedules",
    "POST /v1/knowledge/schedules/{schedule_id}/enabled",
    "DELETE /v1/knowledge/schedules/{schedule_id}",
    "GET /v1/simulations/scenarios",
    "POST /v1/simulations/scenarios",
    "GET /v1/simulations/scenarios/{name}",
    "PUT /v1/simulations/scenarios/{name}",
    "DELETE /v1/simulations/scenarios/{name}",
    "GET /v1/simulations/gate",
    "GET /v1/simulations/runs",
    "POST /v1/simulations/runs",
    "GET /v1/simulations/runs/{run_id}",
    "GET /v1/sessions/{session_id}/scenario-draft",
    "GET /v1/automations",
    "POST /v1/automations",
    "GET /v1/automations/{automation_id}",
    "PUT /v1/automations/{automation_id}",
    "POST /v1/automations/{automation_id}/propose",
    "POST /v1/automations/{automation_id}/approve",
    "POST /v1/automations/{automation_id}/reject",
    "POST /v1/automations/{automation_id}/retire",
    "POST /v1/automations/{automation_id}/pause",
    "POST /v1/automations/{automation_id}/resume",
    "POST /v1/automations/{automation_id}/secret",
    "POST /v1/automations/{automation_id}/run",
    "GET /v1/automations/{automation_id}/runs",
    "GET /v1/automations-catalog",
    "GET /v1/automation-runs",
    "GET /v1/automation-runs/{run_id}",
    "POST /v1/automation-runs/{run_id}/decision",
    "PUT /v1/automation-settings",
    "GET /v1/catalog",
    "GET /v1/org-policies",
    "POST /v1/org-policies/prove",
    "POST /v1/org-policies",
    "PUT /v1/org-policies/{policy_id}",
    "POST /v1/org-policies/{policy_id}/propose",
    "POST /v1/org-policies/{policy_id}/approve",
    "POST /v1/org-policies/{policy_id}/reject",
    "POST /v1/org-policies/{policy_id}/retire",
    "GET /v1/agents",
    "GET /v1/agent-drafts",
    "GET /v1/templates",
    "POST /v1/templates/{template_id}/install",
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
    fields = "".join(comment(p.get("description"), "  ") + f"  {key}{'' if key in required else '?'}: {ts_type(p)};\n" for key, p in sorted(schema.get("properties", {}).items(), key=lambda item: item[0].lower()))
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
            raise SystemExit(f"{route} does not describe its answer: give it a model in one of the northcx/api/*responses.py files")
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
