"""Typed responses of the Agent API (Phase 1, WP 1.6a): every route that declares a response model is called for real and its
answer is checked against the model, so the API reference cannot describe a shape the route does not send."""
import asyncio
import json

from fastapi.testclient import TestClient

from examples.support_agent import support_agent
from northcx.llm import ScriptedLLM, text, tool_call
from northcx.runtime import Runtime
from northcx.server import create_app
from northcx.store import InMemoryStore
from northcx.trace import TraceStore


def declared(app):
    """(method, path, code) -> response model, for every 2xx answer a route declares."""
    return {(m, r.path, code): spec["model"] for r in app.routes for code, spec in (getattr(r, "responses", None) or {}).items()
            if isinstance(code, int) and 200 <= code < 300 and "model" in spec for m in r.methods}


def make_caller(client, models, seen):
    def call(method, path, template=None, **kw):
        r = client.request(method, path, **kw)
        answer = (method, template or path, r.status_code)
        assert answer in models, (method, path, r.status_code, r.text)
        models[answer].model_validate(r.json())  # raises if a field the model promises is missing or has another type
        seen.add(answer)
        return r.json()
    return call


def conversation_flow(call):
    chat = call("POST", "/v1/agents/support/chat", "/v1/agents/{agent_id}/chat", json={"sessionId": "s1", "message": "refund A-1042 500", "customerId": "c1"})
    assert chat["status"] == "needs_approval"
    approval_id = call("GET", "/v1/approvals")["approvals"][0]["id"]
    call("POST", "/v1/approvals/expire", json={"olderThanSeconds": 99999})
    decision = call("POST", f"/v1/approvals/{approval_id}/decision", "/v1/approvals/{approval_id}/decision", json={"approved": False, "note": "no"})
    assert decision["resume"]["status"] == "escalated"
    handoff_id = call("GET", "/v1/handoffs")["handoffs"][0]["id"]
    for path, template in ((f"/v1/handoffs/{handoff_id}", "/v1/handoffs/{handoff_id}"), (f"/v1/handoffs/{handoff_id}/inbox", "/v1/handoffs/{handoff_id}/inbox")):
        call("GET", path, template)
    call("POST", f"/v1/handoffs/{handoff_id}/reply", "/v1/handoffs/{handoff_id}/reply", json={"text": "hello"})
    call("POST", f"/v1/handoffs/{handoff_id}/resolve", "/v1/handoffs/{handoff_id}/resolve", json={"note": "done"})
    call("GET", "/v1/traces")
    call("GET", f"/v1/traces/{chat['traceId']}", "/v1/traces/{trace_id}")
    call("GET", f"/v1/traces/{chat['traceId']}/exports", "/v1/traces/{trace_id}/exports")
    call("GET", "/v1/events/types")
    call("PUT", "/v1/sessions/s1/attachments", "/v1/sessions/{session_id}/attachments", params={"filename": "note.txt"}, content=b"hello", headers={"content-type": "text/plain"})
    for leaf in ("outbox", "attachments", "tags", "transcript", "scenario-draft"):
        call("GET", f"/v1/sessions/s1/{leaf}", f"/v1/sessions/{{session_id}}/{leaf}")
    call("PUT", "/v1/sessions/s1/tags/vip", "/v1/sessions/{session_id}/tags/{tag}")
    call("DELETE", "/v1/sessions/s1/tags/vip", "/v1/sessions/{session_id}/tags/{tag}")
    assert call("GET", "/v1/conversations/search")["conversations"][0]["sessionId"] == "s1"
    call("GET", "/v1/insights/overview")
    call("GET", "/v1/me")
    call("GET", "/v1/keys")


def interrupted_action(models, seen):
    from tests.test_interrupted_actions import SETTLE, held_and_cut_off
    client, approval_id = held_and_cut_off()
    make_caller(client, models, seen)("POST", f"/v1/approvals/{approval_id}/settle", "/v1/approvals/{approval_id}/settle", json=SETTLE)


def release_flow(call):
    A = "/v1/agents/support"
    call("GET", "/v1/agents")
    call("POST", f"{A}/versions", "/v1/agents/{agent_id}/versions", json={"fromBaseline": True, "by": "dev"})
    call("POST", f"{A}/versions", "/v1/agents/{agent_id}/versions", json={"spec": {"id": "support", "instructions": "Be brief.", "tools": ["lookup_order"]}, "by": "dev"})
    call("GET", f"{A}/versions", "/v1/agents/{agent_id}/versions")
    call("GET", f"{A}/versions/1", "/v1/agents/{agent_id}/versions/{number}")
    call("POST", f"{A}/versions/preview", "/v1/agents/{agent_id}/versions/preview", json={"spec": {"id": "support", "instructions": "hi"}})
    call("GET", f"{A}/versions/1/diff/2", "/v1/agents/{agent_id}/versions/{a}/diff/{b}")
    call("GET", f"{A}/versions/1/checklist", "/v1/agents/{agent_id}/versions/{number}/checklist")
    call("GET", "/v1/simulations/gate")
    scenarios = call("GET", "/v1/simulations/scenarios")["scenarios"]
    call("GET", f"/v1/simulations/scenarios/{scenarios[0]['name']}", "/v1/simulations/scenarios/{name}")
    call("POST", "/v1/simulations/scenarios/validate", json={"yaml": "name: tmp-one\ndescription: x\nagent: support\nrequired: false\nmodel:\n- text: hi\nturns:\n- say: hello\n  expect:\n    status: completed\n"})
    run = call("POST", "/v1/simulations/runs", json={"agent": "support", "version": 1, "skipJudge": True})
    call("GET", "/v1/simulations/runs")
    call("GET", f"/v1/simulations/runs/{run['id']}", "/v1/simulations/runs/{run_id}")
    call("GET", f"{A}/environments", "/v1/agents/{agent_id}/environments")
    call("GET", f"{A}/live", "/v1/agents/{agent_id}/live")
    rollout = call("POST", f"{A}/rollouts", "/v1/agents/{agent_id}/rollouts", json={"version": 1, "percent": 50})
    rid = rollout["id"]
    call("GET", f"{A}/rollouts", "/v1/agents/{agent_id}/rollouts")
    call("GET", f"{A}/rollouts/{rid}/comparison", "/v1/agents/{agent_id}/rollouts/{rollout_id}/comparison")
    call("PUT", f"{A}/rollouts/{rid}/percent", "/v1/agents/{agent_id}/rollouts/{rollout_id}/percent", json={"percent": 20})
    call("POST", f"{A}/rollouts/{rid}/abort", "/v1/agents/{agent_id}/rollouts/{rollout_id}/abort")
    call("POST", f"{A}/releases", "/v1/agents/{agent_id}/releases", json={"version": 1, "environment": "dev"})
    call("GET", f"{A}/releases", "/v1/agents/{agent_id}/releases")
    call("POST", f"{A}/promote", "/v1/agents/{agent_id}/promote", json={"version": 1, "from": "dev", "to": "staging"})
    call("POST", f"{A}/rollback", "/v1/agents/{agent_id}/rollback", json={"environment": "dev"})
    rollout = call("POST", f"{A}/rollouts", "/v1/agents/{agent_id}/rollouts", json={"version": 1, "percent": 30})
    call("POST", f"{A}/rollouts/{rollout['id']}/promote", "/v1/agents/{agent_id}/rollouts/{rollout_id}/promote")
    call("POST", "/v1/sessions/s1/feedback", "/v1/sessions/{session_id}/feedback", json={"rating": 5})
    call("PUT", "/v1/sessions/s1/review", "/v1/sessions/{session_id}/review", json={"verdict": "correct"})
    reviewed = call("GET", "/v1/sessions/s1/transcript", "/v1/sessions/{session_id}/transcript")
    assert reviewed["review"]["verdict"] == "correct" and reviewed["rating"] == 5
    assert call("GET", "/v1/conversations/search")["conversations"][0]["rating"] == 5
    call("GET", "/v1/insights/overview")
    call("GET", f"{A}/live", "/v1/agents/{agent_id}/live")  # now with a release behind it
    call("GET", "/v1/catalog")
    call("GET", "/v1/release-requests")
    call("DELETE", "/v1/privacy/sessions/s1", "/v1/privacy/sessions/{session_id:path}")


def held_releases(models, seen):
    """A release that needs a second person, decided in each of the three ways."""
    from tests.test_release_approvals import world
    client, _, key = world()
    ann, ben = (make_caller(HeaderClient(client, key(name)), models, seen) for name in ("ann", "ben"))
    publish = ("POST", "/v1/agents/support/releases", "/v1/agents/{agent_id}/releases")
    for who, decision in ((ann, "cancel"), (ben, "reject"), (ben, "approve")):
        held = ann(*publish, json={"version": 1})
        assert held["status"] == "pending"
        assert ann("GET", "/v1/release-requests")["requests"]
        who("POST", f"/v1/release-requests/{held['id']}/{decision}", f"/v1/release-requests/{{request_id}}/{decision}", json={"note": "no"})
    client.post("/v1/agents/support/releases", headers=key("cat"), json={"version": 1, "environment": "staging"})
    ann("POST", "/v1/agents/support/promote", "/v1/agents/{agent_id}/promote", json={"to": "production"})


class HeaderClient:
    """One client seen as one person."""
    def __init__(self, client, headers):
        self.client, self.headers = client, headers

    def request(self, method, path, **kw):
        return self.client.request(method, path, headers=self.headers, **kw)


def configured_service_flows(models, seen):
    """The routes that answer only when a service or a model is configured, driven through the harnesses of the tests that already cover them."""
    import httpx
    from tests import test_collab, test_events, test_hub, test_improve, test_journeys, test_org_policies, test_qualification, test_scenario_editor, test_shadow, test_try

    client, *_ = test_try.setup([tool_call("lookup_order", {"order_id": "1042"}, "a"), text("Order 1042 was delivered.")])
    make_caller(HeaderClient(client, test_try.H()), models, seen)("POST", "/v1/agents/support/try", "/v1/agents/{agent_id}/try", json={"spec": test_try.SPEC, "message": "where is order 1042?"})

    client, _, _, _ = test_scenario_editor.api()
    client.headers.update(test_scenario_editor.H)
    call = make_caller(client, models, seen)
    call("POST", "/v1/simulations/scenarios", json={"yaml": test_scenario_editor.GOOD})
    name = next(x["name"] for x in client.get("/v1/simulations/scenarios").json()["scenarios"] if x["source"] == "managed")
    call("PUT", f"/v1/simulations/scenarios/{name}", "/v1/simulations/scenarios/{name}", json={"yaml": test_scenario_editor.GOOD})
    call("DELETE", f"/v1/simulations/scenarios/{name}", "/v1/simulations/scenarios/{name}")

    stored = {"r1": test_qualification.run([test_qualification.result("r", True, True)])}
    stored["r1"].id = "r1"
    client, _ = test_qualification.client(stored)
    client.headers.update({"authorization": f"Bearer {test_qualification.KEY}"})
    call = make_caller(client, models, seen)
    call("POST", "/v1/agents/support/qualifications", "/v1/agents/{agent_id}/qualifications", json={"model": test_qualification.M, "runId": "r1"})
    call("GET", "/v1/agents/support/qualifications", "/v1/agents/{agent_id}/qualifications")

    client, _, key, _ = test_org_policies.world()
    ann, ben = (make_caller(HeaderClient(client, key(name)), models, seen) for name in ("ann", "ben"))
    limit = test_org_policies.REFUND_LIMIT
    ann("POST", "/v1/org-policies/prove", json={k: limit[k] for k in ("policy", "config", "cases")})
    policy = ann("POST", "/v1/org-policies", json=limit)["id"]
    url, route = f"/v1/org-policies/{policy}", "/v1/org-policies/{policy_id}"
    ann("PUT", url, route, json={"cases": limit["cases"]})
    for decision in ("reject", "approve"):
        ann("POST", f"{url}/propose", f"{route}/propose")
        ben("POST", f"{url}/{decision}", f"{route}/{decision}", json={"note": "seen"})
        if decision == "reject":
            ann("PUT", url, route, json={})
    ann("PUT", url, route, json={})
    assert ann("GET", "/v1/org-policies")["policies"][0]["inForce"]
    ben("POST", f"{url}/retire", f"{route}/retire", json={})

    client, *_ = test_shadow.setup([test_shadow.text("On its way."), test_shadow.text("Tomorrow.")])
    client.headers.update(test_shadow.H())
    call = make_caller(client, models, seen)
    test_shadow.chat(client)
    draft = call("GET", "/v1/shadow/drafts")["drafts"][0]["id"]
    call("POST", f"/v1/shadow/drafts/{draft}/decision", "/v1/shadow/drafts/{draft_id}/decision", json={"action": "send"})
    call("GET", "/v1/shadow/summary")

    client, *_ = test_hub.world()
    call = make_caller(HeaderClient(client, test_hub.H), models, seen)
    call("GET", "/v1/templates")
    call("POST", "/v1/templates/delivery-problems/install", "/v1/templates/{template_id}/install", json={"agentId": "late-parcels"})
    assert call("GET", "/v1/agent-drafts")["drafts"]

    client, _ = test_events.api_with_webhook(lambda req: httpx.Response(200))
    client.headers.update(test_events.H)
    call = make_caller(client, models, seen)
    client.post("/v1/agents/support/chat", json={"sessionId": "s9", "message": "hello"})
    client.post("/v1/sessions/s9/feedback", json={"rating": 4})
    call("GET", "/v1/events")
    call("POST", "/v1/events/test", json={"type": "handoff.created"})

    client, _, _ = test_collab.api(assist_script=[test_collab.text(json.dumps(test_collab.SUGGESTION))])
    client.headers.update(test_collab.H)
    handoff_id = test_collab.chat(client)["handoffId"]
    make_caller(client, models, seen)("POST", f"/v1/handoffs/{handoff_id}/assist", "/v1/handoffs/{handoff_id}/assist")

    client, _, _, key, _ = test_improve.world([test_improve.text(test_improve.revised())])
    client.headers.update(key("dev", "developer"))
    make_caller(client, models, seen)("POST", "/v1/agents/acme/improve", "/v1/agents/{agent_id}/improve", json={"focus": "Stop promising delivery dates", "createDraft": True})

    client, _ = test_journeys.api(test_journeys.text("```json\n" + json.dumps(test_journeys.REFUND) + "\n```"))
    client.headers.update(test_journeys.H)
    call = make_caller(client, models, seen)
    call("POST", "/v1/agents/support/journeys/draft", "/v1/agents/{agent_id}/journeys/draft", json={"description": "When someone wants their money back, find the order, then refund it."})
    call("POST", "/v1/agents/support/journeys/scenarios", "/v1/agents/{agent_id}/journeys/scenarios", json={"journey": test_journeys.REFUND})


def connected_phones(models, seen):
    from tests.test_phone_setup import ACCESS, APP_SECRET, SMS, TOKEN, WHATSAPP, world
    client, _, _, _ = world()
    with client:
        for path, form in (("/v1/channels/sms", {**SMS, "token": TOKEN}), ("/v1/channels/whatsapp", {**WHATSAPP, "token": ACCESS, "appSecret": APP_SECRET})):
            for method, leaf, body in (("PUT", "", form), ("GET", "", None), ("POST", "/enabled", {"enabled": False}), ("DELETE", "", None)):
                r = client.request(method, path + leaf, json=body)
                answer = (method, path + leaf, r.status_code)
                models[answer].model_validate(r.json())
                seen.add(answer)


async def connected_system(models, seen):
    """Another system from connecting it to disconnecting it. The stand-in for the system needs the test's own event loop, so these calls are awaited."""
    from tests.mcp_fake import URL, FakeMcp
    from tests.test_connections_api import SHOP, world
    async with FakeMcp().running() as fake:
        client, keys, _ = await world(fake)

        async def call(method, leaf, template="/{connection_id}", **kw):
            r = await client.request(method, f"/v1/connections{leaf}", headers=keys["admin"], **kw)
            answer = (method, f"/v1/connections{template}", r.status_code)
            models[answer].model_validate(r.json())
            seen.add(answer)
            return r.json()
        one = "/" + (await call("POST", "", "", json={"name": "shop", "url": URL, "secret": "orders"}))["id"]
        offered = (await call("POST", f"{one}/review", "/{connection_id}/review"))["tools"]
        await call("POST", f"{one}/approve", "/{connection_id}/approve", json={"tools": {t["name"]: t["fingerprint"] for t in offered if t["name"] == SHOP}})
        await call("POST", f"{one}/check", "/{connection_id}/check")
        assert (await call("GET", one))["actions"][0]["name"] == SHOP
        await call("PUT", one, json={"enabled": False})
        await call("GET", "", "")
        await call("DELETE", one)


def signed_in_person(models, seen):
    from tests.test_people import ADMIN, App, as_user
    app = App()
    call = make_caller(app.client, models, seen)
    call("POST", "/v1/people/sign-in", headers=as_user(), json={"name": "Ana", "email": "ana@example.com", "emailConfirmed": True})
    one = f"/v1/people/{app.person()}"
    call("PUT", one, "/v1/people/{person_id}", headers=ADMIN, json={"role": "reviewer"})
    call("POST", one + "/remove", "/v1/people/{person_id}/remove", headers=ADMIN)
    call("GET", "/v1/people", headers=ADMIN)


def test_every_typed_route_answers_with_its_declared_shape():
    from tests.test_rollout import H, api
    script = [tool_call("issue_refund", {"order_id": "A-1042", "amount": 500, "reason": "late"}, "t1"),
              tool_call("handoff_to_human", {"reason": "asked"}, "t2"), text("passed")]
    rt = Runtime(ScriptedLLM(script), InMemoryStore(), TraceStore())
    app = create_app(rt, rt.traces, {"support": support_agent()})
    models, seen = declared(app), set()
    conversation_flow(make_caller(TestClient(app), models, seen))
    client, _, _ = api()
    client.headers.update(H)
    client.post("/v1/agents/support/chat", json={"sessionId": "s1", "message": "hi"})  # a conversation for the review and draft routes
    release_flow(make_caller(client, models, seen))
    interrupted_action(models, seen)
    held_releases(models, seen)
    configured_service_flows(models, seen)
    asyncio.run(connected_system(models, seen))
    connected_phones(models, seen)
    signed_in_person(models, seen)
    from tests.test_staff_api_responses import in_memory, staff_flows
    staff_flows(*in_memory(), models, seen)
    assert seen == set(models), f"routes with a response model that this test did not call: {sorted(set(models) - seen)}"


def test_a_model_does_not_drop_fields_a_route_adds():
    from northcx.api.responses import Handoff
    assert json.loads(Handoff.model_validate({**HANDOFF, "newField": 1}).model_dump_json())["newField"] == 1


HANDOFF = {"id": "h", "sessionId": "s", "traceId": "t", "agentId": "a", "customerId": None, "trigger": "x", "reason": "asked", "topics": [], "state": "open", "createdAt": 1.0,
           "resolvedBy": None, "resolvedAt": None, "note": None, "summary": None, "queue": "general", "afterHours": False}


def test_the_conversation_routes_answer_with_their_declared_shape_on_postgres(engine):
    """The same check against Postgres-backed stores, where a stored value can come back as another type than in memory. Skipped without a database."""
    from northcx.db import PgApprovalStore, PgHandoffs, PgInsightsSource, PgMemoryStore, PgOutbox, PgTraceStore
    from northcx.insights import InsightsService
    from northcx.outbox import Outbox
    script = [tool_call("issue_refund", {"order_id": "A-1042", "amount": 500, "reason": "late"}, "t1"),
              tool_call("handoff_to_human", {"reason": "asked"}, "t2"), text("passed")]
    rt = Runtime(ScriptedLLM(script), PgMemoryStore(engine), PgTraceStore(engine), PgApprovalStore(engine), Outbox(PgOutbox(engine)), PgHandoffs(engine))
    app = create_app(rt, rt.traces, {"support": support_agent()}, insights=InsightsService(PgInsightsSource(engine)))
    models, seen = declared(app), set()
    conversation_flow(make_caller(TestClient(app), models, seen))
    assert seen and seen <= set(models)
