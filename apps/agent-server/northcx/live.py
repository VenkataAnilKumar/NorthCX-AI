"""Live updates: tells the app that the approvals, hand-offs or drafts changed, as soon as the change is saved.

The database announces it (a trigger on the three tables, migration 0061), so a change made by any copy of the server, or by a background
job, reaches every copy. Each copy listens on one connection of its own and wakes the people connected to it. An announcement only names the
table and the tenant, never what changed: the app then asks for the list as usual, with that person's own permissions."""
from __future__ import annotations

import asyncio
import logging
from typing import Any, AsyncIterator, Callable

from .tenancy import DEFAULT_TENANT

log = logging.getLogger("northcx.live")
CHANNEL = "northcx_changed"
LISTS = {"approvals": "approvals:read", "handoffs": "handoffs:read", "drafts": "shadow:review"}  # each list and the permission to read it
TABLES = {"approvals": "approvals", "handoffs": "handoffs", "shadow_drafts": "drafts"}
CHECK_SECONDS = 15.0  # how often a quiet connection is tested, and a person's key checked again
GATHER_SECONDS = 0.5  # changes that follow one another this closely are announced together
MAX_SECONDS = 280.0  # then the browser connects again, which moves people on after an update of the server


class _Watcher:
    def __init__(self, tenant: str, lists: frozenset[str]):
        self.tenant, self.lists = tenant, lists
        self.changed: set[str] = set()
        self.wake = asyncio.Event()


class LiveUpdates:
    def __init__(self, engine: Any):
        self.engine = engine
        self._watchers: set[_Watcher] = set()
        self._stopped = False

    def announce(self, lists: frozenset[str], tenant: str | None = None) -> None:
        """Wake whoever may read one of these lists. Without a tenant: everybody."""
        for w in self._watchers:
            if (tenant is None or w.tenant == tenant) and (news := lists & w.lists):
                w.changed |= news
                w.wake.set()

    def stop(self) -> None:
        """The server is stopping: end every open connection, which would otherwise keep it from stopping."""
        self._stopped = True
        for w in self._watchers:
            w.wake.set()

    def _on_notify(self, _conn: Any, _pid: int, _channel: str, payload: str) -> None:
        table, _, tenant = payload.partition(" ")
        if table in TABLES:
            self.announce(frozenset({TABLES[table]}), tenant or DEFAULT_TENANT)

    async def keep_current(self, retry: float = 2.0) -> None:
        """Listens to the database for as long as the server runs. While that fails, the app still asks every few seconds."""
        failing = False
        while True:
            try:
                async with self.engine.connect() as conn:  # kept for good, so the listener has the engine's address, password and encryption
                    raw = (await conn.get_raw_connection()).driver_connection
                    try:
                        await raw.add_listener(CHANNEL, self._on_notify)
                        if failing:
                            log.info("live updates work again")
                            failing = False
                            self.announce(frozenset(LISTS))  # what changed in between was not announced
                        while True:
                            await asyncio.sleep(CHECK_SECONDS)
                            await raw.fetchval("select 1", timeout=10)
                    finally:
                        await conn.invalidate()  # closed, so it never goes back to the pool with a listener on it
            except Exception as e:  # noqa: BLE001  (the database was unreachable: try again)
                if not failing:
                    log.warning("live updates stopped, trying again: %s", e)
                failing = True
            await asyncio.sleep(retry)

    async def watch(self, tenant: str, lists: frozenset[str], still_allowed: Callable[[], Any]) -> AsyncIterator[list[str] | None]:
        """The names of the lists that changed, each time some did, and None on a quiet check. Ends when the person's key no longer works."""
        w = _Watcher(tenant, lists)
        self._watchers.add(w)
        clock = asyncio.get_running_loop().time
        end, check = clock() + MAX_SECONDS, clock() + CHECK_SECONDS
        try:
            while not self._stopped and clock() < end:
                try:
                    await asyncio.wait_for(w.wake.wait(), max(0.0, check - clock()))
                except asyncio.TimeoutError:
                    pass
                if self._stopped:
                    return
                if clock() >= check:
                    if not await still_allowed():
                        return
                    check = clock() + CHECK_SECONDS
                w.wake.clear()
                news, w.changed = sorted(w.changed), set()
                yield news or None
                if news:
                    await asyncio.sleep(GATHER_SECONDS)
        finally:
            self._watchers.discard(w)
