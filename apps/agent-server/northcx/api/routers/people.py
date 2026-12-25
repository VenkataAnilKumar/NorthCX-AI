"""Routes for the people who sign in to the app: the waiting list and their roles."""
from __future__ import annotations

from typing import Any

from fastapi import FastAPI, Request

from northcx.access import NO_ROLE, ROLES, Identity
from northcx.api.common import _err
from northcx.api.deps import AppDeps
from northcx.api.models import PersonRoleBody, SignInBody
from northcx.api.access_responses import People, PersonOut, SignIn
from northcx.people import PersonError, person_json


def register(app: FastAPI, d: AppDeps) -> None:
    access, people, record = d.access, d.access.people, d.record

    @app.post("/v1/people/sign-in", responses={200: {"model": SignIn}})
    async def sign_in(body: SignInBody, request: Request) -> Any:
        """For the app's server, with the pass it signed for this person: puts somebody new on the waiting list, and says whether they have a role.
        `needsFirstAdmin` is true while nobody could give them one."""
        user_id = people.user_of(request.headers.get("authorization", "")[7:])
        if user_id is None:
            return _err(400, "bad_request", "Only the app signs people in, with a pass")
        p, new = await people.sign_in(user_id, body.name, body.email, body.email_confirmed)
        request.state.identity = Identity(p.name, p.role if p.state == "active" else NO_ROLE, p.id)
        if new:
            await record(request, "person.ask", p.name)
        return {"state": p.state, "name": p.name, "permissions": sorted(ROLES[p.role]) if p.state == "active" else [],
                "needsFirstAdmin": p.state != "active" and not await access.has_admin()}

    @app.get("/v1/people", responses={200: {"model": People}})
    async def list_people() -> Any:
        return {"signIn": people.configured, "people": [person_json(p) for p in await people.repo.list()]}

    @app.put("/v1/people/{person_id}", responses={200: {"model": PersonOut}})
    async def give_role(person_id: str, body: PersonRoleBody, request: Request) -> Any:
        """Give somebody a role, or another one. It counts from their next request on, and also brings back somebody who was removed."""
        try:
            if body.role != "admin":
                await access.keep_an_admin(person_id)
            p, before = await people.give_role(person_id, body.role, request.state.identity.name, body.name)
        except KeyError:
            return _err(404, "not_found", "Unknown person")
        except PersonError as e:
            return _err(400, "bad_request", str(e))
        except ValueError as e:
            return _err(409, "conflict", str(e))
        await record(request, "person.role", p.name, role=p.role, before=before, person=p.id)
        return person_json(p)

    @app.post("/v1/people/{person_id}/remove", responses={200: {"model": PersonOut}})
    async def remove(person_id: str, request: Request) -> Any:
        """Their access ends with their next request, and their live connection within seconds. Access keys they hold are separate and keep working."""
        try:
            await access.keep_an_admin(person_id)
            p = await people.remove(person_id, request.state.identity.name)
        except KeyError:
            return _err(404, "not_found", "Unknown person")
        except ValueError as e:
            return _err(409, "conflict", str(e))
        await record(request, "person.remove", p.name, role=p.role, person=p.id)
        return person_json(p)
