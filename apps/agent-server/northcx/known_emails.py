"""Which email addresses a customer wrote in a conversation, so that a tool can check that an order is theirs.

The agent never decides this, and usually cannot: personal data is masked before the model reads a message. The server looks at the message first and keeps
a fingerprint of each address (a keyed hash, not the address). A tool asks `ToolContext.emails.has(address)` with the address its own system holds. Only
the last few count, so a list of guessed addresses in one message proves nothing."""
from __future__ import annotations

import hashlib
import hmac
import secrets
import time
from dataclasses import dataclass, field
from typing import Any, Protocol

from .safety.pii import EMAIL

KEEP = 3


def _fingerprint(key: bytes, address: str) -> str:
    return hmac.new(key, b"northcx:known-email:" + address.strip().lower().encode(), hashlib.sha256).hexdigest()


@dataclass(frozen=True)
class KnownEmails:
    fingerprints: frozenset[str] = frozenset()
    key: bytes = field(default=b"", repr=False)

    def __bool__(self) -> bool:
        return bool(self.fingerprints)

    def has(self, address: str | None) -> bool:
        return bool(address and address.strip()) and _fingerprint(self.key, address or "") in self.fingerprints


class KnownEmailRepo(Protocol):
    async def add(self, session_id: str, fingerprints: list[str], now: float) -> None: ...
    async def latest(self, session_id: str, limit: int) -> list[str]: ...


class InMemoryKnownEmails:
    def __init__(self) -> None:
        self._items: dict[str, dict[str, float]] = {}

    async def add(self, session_id: str, fingerprints: list[str], now: float) -> None:
        self._items.setdefault(session_id, {}).update(dict.fromkeys(fingerprints, now))

    async def latest(self, session_id: str, limit: int) -> list[str]:
        seen = self._items.get(session_id, {})
        return sorted(seen, key=lambda f: seen[f], reverse=True)[:limit]

    def session(self, session_id: str) -> list[dict[str, Any]]:
        return [{"fingerprint": f, "written_at": t} for f, t in self._items.get(session_id, {}).items()]

    def erase_session(self, session_id: str) -> int:
        return len(self._items.pop(session_id, {}))


class EmailMemory:
    def __init__(self, repo: KnownEmailRepo | None = None, key: str | None = None):
        self.repo = repo or InMemoryKnownEmails()
        self.key = key.encode() if key else secrets.token_bytes(32)

    async def note(self, session_id: str, text: str) -> None:
        written = list(dict.fromkeys(a.lower() for a in EMAIL.findall(text)))
        if written:
            await self.repo.add(session_id, [_fingerprint(self.key, a) for a in written[-KEEP:]], time.time())

    async def of(self, session_id: str) -> KnownEmails:
        return KnownEmails(frozenset(await self.repo.latest(session_id, KEEP)), self.key)
