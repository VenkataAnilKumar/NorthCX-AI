"""Response bodies of the routes for people, access keys and the audit log. northcx/api/responses.py says what these models are for."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import Field

from northcx.api.responses import AccessKey, Response

PersonState = Literal["waiting", "active", "removed"]


class PersonOut(Response):
    id: str
    name: str
    email: str
    emailConfirmed: bool
    state: PersonState
    role: str | None
    askedAt: float
    roleBy: str | None
    roleAt: float | None
    removedAt: float | None
    removedBy: str | None
    lastUsedAt: float | None


class People(Response):
    signIn: bool  # whether people can sign in through the app at all
    people: list[PersonOut]


class SignIn(Response):
    state: PersonState
    name: str
    permissions: list[str]
    needsFirstAdmin: bool


class NewAccessKey(AccessKey):
    key: str = Field(description="The key to hand over. It cannot be shown a second time.")


class AuditEntry(Response):
    """One thing someone did, or tried to. It never holds what a customer said."""
    id: int
    at: float
    actor: str
    role: str
    keyId: str | None
    action: str
    target: str
    outcome: str
    detail: dict[str, Any]


class AuditPage(Response):
    entries: list[AuditEntry]


class AuditNames(Response):
    actors: list[str]
    actions: list[str]


class AuditCheck(Response):
    """Whether every entry is as it was written."""
    ok: bool
    checked: int = Field(default=None, description="Left out, like the rest, for an organization that shares this server: the log runs through every organization's entries.")
    brokenAt: int | None = None
    reason: str | None = None
    head: str | None = None
