"""People who sign in to the app: the pass its server signs, the waiting list, their roles, and removing them."""
import asyncio

import pytest
from fastapi.testclient import TestClient

from northcx.access import AccessControl, LimitConfig
from northcx.audit import InMemoryAudit
from northcx.llm import ScriptedLLM
from northcx.people import InMemoryPeople, PeopleService, make_pass
from northcx.runtime import Runtime
from northcx.server import create_app
from northcx.store import InMemoryStore
from northcx.tokens import TokenSigner
from northcx.trace import TraceStore

SECRET = "s" * 40
ADMIN = {"authorization": "Bearer admin-key"}


class App:
    def __init__(self, secret=SECRET, api_key="admin-key", limits=None):
        self.audit = InMemoryAudit()
        self.access = AccessControl(bootstrap_key=api_key, limits=limits, signer=TokenSigner(b"t" * 32))
        self.access.people = PeopleService(secret)
        traces = TraceStore()
        self.client = TestClient(create_app(Runtime(ScriptedLLM([]), InMemoryStore(), traces), traces, {}, api_key, access=self.access, audit=self.audit))

    def sign_in(self, user="u1", name="Ana", email="ana@example.com", confirmed=True, headers=None):
        return self.client.post("/v1/people/sign-in", headers=headers or as_user(user), json={"name": name, "email": email, "emailConfirmed": confirmed})

    def person(self, user="u1", role=None, **kw):
        """Somebody on the list, with a role when one is given."""
        self.sign_in(user, **kw)
        p = asyncio.run(self.access.people.repo.by_user(user))
        if role:
            assert self.client.put(f"/v1/people/{p.id}", headers=ADMIN, json={"role": role}).status_code == 200
        return p.id

    def entries(self, action):
        return [e for e in asyncio.run(self.audit.list(200)) if e.action == action]


def as_user(user="u1", secret=SECRET):
    return {"authorization": f"Bearer {make_pass(secret, user)}"}


@pytest.fixture
def app():
    return App()


# ---------------- waiting for a role ----------------
def test_somebody_new_waits_and_can_do_nothing_until_an_admin_gives_them_a_role(app):
    assert app.sign_in().json() == {"state": "waiting", "name": "Ana", "permissions": [], "needsFirstAdmin": False}
    r = app.client.get("/v1/approvals", headers=as_user())
    assert r.status_code == 403 and "Ask your NorthCX admin" in r.json()["error"]["message"]
    assert app.client.get("/v1/me", headers=as_user()).json()["permissions"] == []
    listed = app.client.get("/v1/people", headers=ADMIN).json()
    assert listed["signIn"] is True and [(p["name"], p["email"], p["state"], p["role"]) for p in listed["people"]] == [("Ana", "ana@example.com", "waiting", None)]

    assert app.client.put(f"/v1/people/{listed['people'][0]['id']}", headers=ADMIN, json={"role": "reviewer"}).json()["state"] == "active"
    me = app.client.get("/v1/me", headers=as_user()).json()
    assert (me["name"], me["role"], me["keyId"]) == ("Ana", "reviewer", listed["people"][0]["id"])
    assert app.client.get("/v1/approvals", headers=as_user()).status_code == 200 and app.client.get("/v1/audit", headers=as_user()).status_code == 403
    assert "approvals:decide" in app.sign_in().json()["permissions"]


def test_the_audit_log_names_the_person_who_asked_got_a_role_and_acted(app):
    ana = app.person(role="admin")
    app.sign_in()  # a second visit is not a second request
    app.client.post("/v1/keys", headers=as_user(), json={"name": "shop", "role": "channel"})
    assert [(e.actor, e.target) for e in app.entries("person.ask")] == [("Ana", "Ana")]
    assert [(e.actor, e.target, e.detail["role"], e.detail["before"]) for e in app.entries("person.role")] == [("bootstrap", "Ana", "admin", None)]
    assert [(e.actor, e.role, e.key_id) for e in app.entries("key.create")] == [("Ana", "admin", ana)]


def test_only_an_admin_sees_people_and_gives_roles(app):
    ana = app.person(role="release_manager")
    for method, path, body in [("GET", "/v1/people", None), ("PUT", f"/v1/people/{ana}", {"role": "admin"}), ("POST", f"/v1/people/{ana}/remove", {})]:
        assert app.client.request(method, path, headers=as_user(), json=body).status_code == 403
        assert app.client.request(method, path, json=body).status_code == 401


@pytest.mark.parametrize("role", ["channel", "trigger", "customer_session", "owner", ""])
def test_a_person_cannot_get_the_role_of_a_program(app, role):
    ana = app.person()
    assert app.client.put(f"/v1/people/{ana}", headers=ADMIN, json={"role": role}).status_code == 400 and app.sign_in().json()["state"] == "waiting"


def test_an_unknown_person_is_not_found(app):
    assert app.client.put("/v1/people/00000000", headers=ADMIN, json={"role": "viewer"}).status_code == 404
    assert app.client.post("/v1/people/00000000/remove", headers=ADMIN).status_code == 404


# ---------------- the pass ----------------
def test_a_pass_that_this_app_did_not_sign_is_refused(app):
    app.person(role="admin")
    app.person("u2", name="Ben")
    good = make_pass(SECRET, "u1")
    ben = make_pass(SECRET, "u2")
    forged = [make_pass("x" * 40, "u1"), good[:-1] + ("A" if good[-1] != "A" else "B"), good + "A", good.partition(".")[0], good.partition(".")[0] + ".",
              good.partition(".")[0] + "." + ben.partition(".")[2], "ncxp_", "ncxp_.", "ncxp_%%%.x", "ncxp_é.x", "ncxp_" + "A" * 5000]
    for token in forged:
        for r in (app.client.get("/v1/me", headers={"authorization": f"Bearer {token}".encode()}), app.sign_in(headers={"authorization": f"Bearer {token}".encode()})):
            assert r.status_code in (401, 429), token
    assert app.client.get("/v1/me", headers=as_user()).json()["name"] == "Ana"


def test_an_access_key_is_not_a_pass_and_guessing_is_slowed_down():
    app = App(limits=LimitConfig(auth_failures_per_minute=3))
    assert app.sign_in(headers=ADMIN).status_code == 400
    assert [app.sign_in(headers=as_user(secret="x" * 40)).status_code for _ in range(5)] == [401, 401, 401, 429, 429]
    assert app.sign_in().status_code == 200  # a genuine one still works


def test_without_the_shared_secret_nobody_signs_in_and_keys_work_as_before():
    app = App(secret=None)
    assert app.sign_in().status_code == 401 and app.client.get("/v1/me", headers=as_user()).status_code == 401
    assert app.client.get("/v1/people", headers=ADMIN).json() == {"signIn": False, "people": []}


def test_a_short_secret_is_refused_with_a_way_to_make_one():
    with pytest.raises(ValueError, match="at least 32 characters.*openssl rand"):
        PeopleService("YOUR_APP_SECRET")


def test_the_shared_secret_turns_authentication_on_before_any_key_exists():
    app = App(api_key=None)
    assert app.client.get("/v1/approvals").status_code == 401
    assert App(api_key=None, secret=None).client.get("/v1/approvals").status_code == 200


# ---------------- names ----------------
def test_a_name_follows_the_app_until_there_is_a_role_and_then_only_an_admin_changes_it(app):
    ana = app.person()
    assert app.sign_in(name="Ana García").json()["name"] == "Ana García"
    app.client.put(f"/v1/people/{ana}", headers=ADMIN, json={"role": "reviewer"})
    assert app.sign_in(name="Ben", email="new@example.com").json()["name"] == "Ana García"  # she cannot sign the audit log as somebody else
    assert app.client.get("/v1/people", headers=ADMIN).json()["people"][0]["email"] == "new@example.com"
    assert app.client.put(f"/v1/people/{ana}", headers=ADMIN, json={"role": "reviewer", "name": "Ana G."}).json()["name"] == "Ana G."


def test_two_people_cannot_have_the_same_name_in_the_audit_log(app):
    app.person(role="reviewer")
    ben = app.person("u2", name="ana")
    r = app.client.put(f"/v1/people/{ben}", headers=ADMIN, json={"role": "reviewer"})
    assert r.status_code == 400 and "already" in r.json()["error"]["message"]
    assert app.client.put(f"/v1/people/{ben}", headers=ADMIN, json={"role": "reviewer", "name": "Ana B."}).status_code == 200


@pytest.mark.parametrize("given,kept", [("sso: boss@example.com", "sso boss@example.com"), ("<b>Ana</b>\n", "b Ana b"), ("  Zoë   O’Neil ", "Zoë O’Neil"), ("", "ana@example.com"), ("Ñ" * 200, "Ñ" * 80)])
def test_a_name_from_the_app_is_made_safe(app, given, kept):
    assert app.sign_in(name=given).json()["name"] == kept


def test_an_admin_cannot_write_a_name_that_means_something_else(app):
    ana = app.person()
    for name in ("sso: boss", "", "   ", "a\nb"):
        assert app.client.put(f"/v1/people/{ana}", headers=ADMIN, json={"role": "viewer", "name": name}).status_code == 400


# ---------------- changing and removing ----------------
def test_a_new_role_counts_from_the_next_request(app):
    ana = app.person(role="admin")
    assert app.client.get("/v1/keys", headers=as_user()).status_code == 200
    app.client.put(f"/v1/people/{ana}", headers=ADMIN, json={"role": "viewer"})
    assert app.client.get("/v1/keys", headers=as_user()).status_code == 403


def test_removing_somebody_stops_everything_they_opened_at_once(app):
    ana = app.person(role="admin")
    chat = app.client.post("/v1/chat-tokens", headers=as_user(), json={"sessionId": "s1"})
    assert chat.status_code == 201, chat.text
    chat = {"authorization": f"Bearer {chat.json()['token']}"}
    assert app.client.get("/v1/sessions/s1/outbox", headers=chat).status_code == 200
    assert app.client.post(f"/v1/people/{ana}/remove", headers=ADMIN).json()["state"] == "removed"
    assert app.client.get("/v1/approvals", headers=as_user()).status_code == 403 and app.client.get("/v1/sessions/s1/outbox", headers=chat).status_code == 401
    assert app.sign_in(name="Somebody new").json() == {"state": "removed", "name": "Ana", "permissions": [], "needsFirstAdmin": False}
    assert [e.target for e in app.entries("person.remove")] == ["Ana"]
    app.client.put(f"/v1/people/{ana}", headers=ADMIN, json={"role": "viewer"})  # and back again
    assert app.client.get("/v1/me", headers=as_user()).json()["role"] == "viewer"


def test_the_last_admin_cannot_be_removed_or_given_another_role():
    app = App(api_key=None)
    assert app.sign_in().json()["needsFirstAdmin"] is True
    ana = asyncio.run(app.access.people.repo.by_user("u1")).id
    asyncio.run(app.access.people.give_role(ana, "admin", "cli"))
    ben = app.person("u2", name="Ben")
    assert app.sign_in("u2", "Ben").json()["needsFirstAdmin"] is False
    for r in (app.client.post(f"/v1/people/{ana}/remove", headers=as_user()), app.client.put(f"/v1/people/{ana}", headers=as_user(), json={"role": "viewer"})):
        assert r.status_code == 409 and "last active admin" in r.json()["error"]["message"]
    assert app.client.put(f"/v1/people/{ana}", headers=as_user(), json={"role": "admin", "name": "Ana A."}).status_code == 200
    assert app.client.put(f"/v1/people/{ben}", headers=as_user(), json={"role": "admin"}).status_code == 200
    assert app.client.post(f"/v1/people/{ana}/remove", headers=as_user()).status_code == 200


def test_an_admin_who_signs_in_counts_when_the_last_admin_key_is_removed():
    app = App(api_key=None)
    key, _ = asyncio.run(app.access.issue("old", "admin", "cli"))
    with pytest.raises(ValueError, match="last active admin"):
        asyncio.run(app.access.revoke(key.key_id, "x"))
    app.sign_in()
    ana = asyncio.run(app.access.people.repo.by_user("u1")).id
    asyncio.run(app.access.people.give_role(ana, "admin", "cli"))
    asyncio.run(app.access.revoke(key.key_id, "x"))
    assert app.client.get("/v1/keys", headers=as_user()).status_code == 200


# ---------------- storage ----------------
async def test_the_database_keeps_people_as_the_memory_does(engine):
    from northcx.db import PgPeople
    from northcx.tenancy import TENANT

    seen = []
    for repo in (InMemoryPeople(), PgPeople(engine)):
        s = PeopleService(SECRET, repo)
        both = await asyncio.gather(*(s.sign_in("u1", "Ana", "ana@example.com", False) for _ in range(6)))  # several windows at once
        assert sum(new for _, new in both) == 1 and len({p.id for p, _ in both}) == 1
        ana = both[0][0].id
        await s.sign_in("u2", "Ben", "ben@example.com", True)
        await s.give_role(ana, "reviewer", "boss")
        await repo.touch(ana, 5.0)
        await s.sign_in("u1", "Other", "ana2@example.com", True)
        ben = await repo.by_user("u2")
        await s.remove(ben.id, "boss")
        seen.append([(p.user_id, p.name, p.email, p.email_confirmed, p.role, p.state, p.role_by, p.removed_by, p.last_used_at) for p in await repo.list()])
        assert await repo.get("nobody") is None and await repo.by_user("nobody") is None
    assert seen[0] == seen[1] == [("u2", "Ben", "ben@example.com", True, None, "removed", None, "boss", None),
                                  ("u1", "Ana", "ana2@example.com", True, "reviewer", "active", "boss", None, 5.0)]
    token = TENANT.set("acme")
    try:
        assert await PgPeople(engine).list() == []
    finally:
        TENANT.reset(token)


def test_the_command_line_makes_the_first_admin(db_url, engine, monkeypatch, capsys):
    from northcx.db import PgAudit, PgPeople
    from northcx.people_cli import main

    monkeypatch.setenv("NORTHCX_DATABASE_URL", db_url)
    assert main(["list"]) == 1 and "NORTHCX_APP_SECRET is not set" in capsys.readouterr().err
    monkeypatch.setenv("NORTHCX_APP_SECRET", SECRET)
    assert main(["role", "ana@example.com", "admin"]) == 1 and "has opened the app yet" in capsys.readouterr().err
    asyncio.run(PeopleService(SECRET, PgPeople(engine)).sign_in("u1", "Ana", "Ana@example.com", False))
    assert main(["role", "ana@example.com", "admin"]) == 0 and "is now admin" in capsys.readouterr().out
    assert main(["remove", "ana@example.com"]) == 1 and "last active admin" in capsys.readouterr().err
    assert main(["list"]) == 0 and "active   admin            Ana" in capsys.readouterr().out
    assert [(e.actor, e.action, e.target) for e in asyncio.run(PgAudit(engine).list(10))] == [("cli", "person.role", "Ana")]


def test_a_pass_looks_as_the_app_makes_it():
    # The same value is in apps/server/src/northcx/shared/pass.test.ts.
    token = "ncxp_dXNlcl9BYi0x.swrbTERGFIU45mcztDZcFaDFLYR3g8HZtdDK7ZWeIec"
    assert make_pass(SECRET, "user_Ab-1") == token and PeopleService(SECRET).user_of(token) == "user_Ab-1"
