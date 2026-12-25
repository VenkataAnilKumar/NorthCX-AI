"""People: those who sign in to the app and use NorthCX with a role, without an access key.

The app and this server share a secret (NORTHCX_APP_SECRET). The app's server signs a pass that names one signed-in person, and sends it where
a key would go. A pass only says who it is. What the person may do is looked up here at every request, so a new role counts, and removing
somebody works, from their next request on. Whoever opens the app without a role is put on a waiting list, where an admin gives them one."""
from __future__ import annotations

import asyncio
import base64
import hashlib
import hmac
import re
import secrets
import time
from dataclasses import dataclass, field, replace
from typing import Any, Protocol

from .groups import GRANTABLE

PASS_PREFIX = "ncxp_"
MIN_SECRET = 32
USER_ID_RE = re.compile(r"^[\x21-\x7e]{1,200}$")
NAME_RE = re.compile(r"^[\w .'’@-]{1,80}$")  # letters of every language: these are people's names. No colon: names such as "sso: ..." mean something else


@dataclass
class Person:
    id: str
    user_id: str  # the app's id for their account
    name: str  # what the audit log calls them. It follows the app until they have a role, then only an admin changes it
    email: str = ""
    email_confirmed: bool = False  # whether the app has checked that the address is theirs
    role: str | None = None
    asked_at: float = field(default_factory=time.time)
    role_by: str | None = None  # who gave the role
    role_at: float | None = None
    removed_at: float | None = None
    removed_by: str | None = None
    last_used_at: float | None = None

    @property
    def state(self) -> str:
        return "removed" if self.removed_at is not None else "active" if self.role else "waiting"


class PersonRepo(Protocol):
    async def list(self) -> list[Person]: ...
    async def get(self, person_id: str) -> Person | None: ...
    async def by_user(self, user_id: str) -> Person | None: ...
    async def add(self, p: Person) -> bool: ...
    async def save(self, p: Person) -> None: ...
    async def touch(self, person_id: str, at: float) -> None: ...


class InMemoryPeople:
    def __init__(self) -> None:
        self._items: dict[str, Person] = {}

    async def list(self) -> list[Person]:
        return sorted((replace(p) for p in self._items.values()), key=lambda p: p.asked_at, reverse=True)

    async def get(self, person_id: str) -> Person | None:
        p = self._items.get(person_id)
        return replace(p) if p else None

    async def by_user(self, user_id: str) -> Person | None:
        return next((replace(p) for p in self._items.values() if p.user_id == user_id), None)

    async def add(self, p: Person) -> bool:
        """False when this account is on the list already."""
        if any(o.user_id == p.user_id for o in self._items.values()):
            return False
        self._items[p.id] = replace(p)
        return True

    async def save(self, p: Person) -> None:
        self._items[p.id] = replace(p)

    async def touch(self, person_id: str, at: float) -> None:
        if person_id in self._items:
            self._items[person_id].last_used_at = at


class PersonError(ValueError):
    pass


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def make_pass(secret: str, user_id: str) -> str:
    """The app's server makes these (apps/server/src/northcx/shared/pass.ts). A pass has no end date: it opens nothing once the person has no role."""
    who = _b64(user_id.encode())
    return f"{PASS_PREFIX}{who}.{_b64(hmac.new(secret.encode(), b'northcx-person-v1|' + who.encode(), hashlib.sha256).digest())}"


def _clean_name(name: str, email: str) -> str:
    """A name from the app, made to fit: people choose those themselves."""
    kept = re.sub(r"\s+", " ", re.sub(r"[^\w .'’@-]", " ", name)).strip()[:80].strip()
    return kept or re.sub(r"[^\w .'’@-]", " ", email).strip()[:80] or "No name"


class PeopleService:
    def __init__(self, secret: str | None = None, repo: PersonRepo | None = None):
        if secret is not None and len(secret) < MIN_SECRET:
            raise ValueError(f"NORTHCX_APP_SECRET must have at least {MIN_SECRET} characters. `openssl rand -base64 32` makes one")
        self._secret, self.repo = secret, repo or InMemoryPeople()
        self._lock = asyncio.Lock()

    @property
    def configured(self) -> bool:
        return self._secret is not None

    def user_of(self, token: str) -> str | None:
        """The account a pass names, when this app signed it."""
        if self._secret is None or not token.startswith(PASS_PREFIX) or len(token) > 400:
            return None
        try:
            who = token[len(PASS_PREFIX):].partition(".")[0]
            user_id = base64.urlsafe_b64decode(who + "=" * (-len(who) % 4)).decode()
        except ValueError:
            return None
        genuine = hmac.compare_digest(make_pass(self._secret, user_id).encode(), token.encode("utf-8", "replace"))
        return user_id if genuine and USER_ID_RE.fullmatch(user_id) else None

    async def sign_in(self, user_id: str, name: str, email: str, email_confirmed: bool) -> tuple[Person, bool]:
        """(the person, whether they are new). Keeps their address up to date, and their name until they have a role."""
        name, email = _clean_name(name, email), email.strip()[:320]
        p = await self.repo.by_user(user_id)
        if p is None:
            p = Person(secrets.token_hex(4), user_id, name, email, email_confirmed)
            if await self.repo.add(p):
                return p, True
            p = await self.repo.by_user(user_id)  # their other window was first
            assert p is not None
        wanted = replace(p, email=email, email_confirmed=email_confirmed, name=name if p.state == "waiting" else p.name)
        if wanted != p:
            async with self._lock:
                now = await self.repo.by_user(user_id)
                assert now is not None
                p = replace(now, email=email, email_confirmed=email_confirmed, name=name if now.state == "waiting" else now.name)
                await self.repo.save(p)
        return p, False

    async def admins(self) -> list[Person]:
        return [p for p in await self.repo.list() if p.state == "active" and p.role == "admin"]

    async def give_role(self, person_id: str, role: str, by: str, name: str | None = None) -> tuple[Person, str | None]:
        """(the person, the role they had). Also brings back somebody who was removed."""
        if role not in GRANTABLE:
            raise PersonError(f"A person can be: {', '.join(GRANTABLE)}")
        async with self._lock:
            p = await self.repo.get(person_id)
            if p is None:
                raise KeyError(person_id)
            name = (name if name is not None else p.name).strip()
            if not NAME_RE.fullmatch(name):
                raise PersonError("Names use letters, digits, spaces and . _ @ - ' (1 to 80 characters)")
            if any(o.id != p.id and o.state == "active" and o.name.casefold() == name.casefold() for o in await self.repo.list()):
                raise PersonError(f"Somebody else is called '{name}' already. Choose a name that tells them apart in the audit log")
            before = p.role if p.state == "active" else None
            p = replace(p, role=role, name=name, role_by=by, role_at=time.time(), removed_at=None, removed_by=None)
            await self.repo.save(p)
        return p, before

    async def remove(self, person_id: str, by: str) -> Person:
        async with self._lock:
            p = await self.repo.get(person_id)
            if p is None:
                raise KeyError(person_id)
            if p.state != "removed":
                p = replace(p, removed_at=time.time(), removed_by=by)
                await self.repo.save(p)
        return p


def person_json(p: Person) -> dict[str, Any]:
    return {"id": p.id, "name": p.name, "email": p.email, "emailConfirmed": p.email_confirmed, "state": p.state, "role": p.role, "askedAt": p.asked_at,
            "roleBy": p.role_by, "roleAt": p.role_at, "removedAt": p.removed_at, "removedBy": p.removed_by, "lastUsedAt": p.last_used_at}
