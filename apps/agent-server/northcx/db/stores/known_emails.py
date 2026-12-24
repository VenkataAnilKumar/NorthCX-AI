"""Postgres store for the fingerprints of the email addresses a customer wrote (northcx/known_emails.py)."""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert

from northcx.db.models import KnownEmailRow
from northcx.db.stores._base import _Base


class PgKnownEmails(_Base):
    async def add(self, session_id: str, fingerprints: list[str], now: float) -> None:
        async with self._sm.begin() as s:
            stmt = pg_insert(KnownEmailRow).values([{"session_id": session_id, "fingerprint": f, "written_at": now} for f in fingerprints])
            await s.execute(stmt.on_conflict_do_update(index_elements=["tenant_id", "session_id", "fingerprint"], set_={"written_at": stmt.excluded.written_at}))

    async def latest(self, session_id: str, limit: int) -> list[str]:
        async with self._ro() as s:
            return list((await s.execute(select(KnownEmailRow.fingerprint).where(KnownEmailRow.session_id == session_id)
                                         .order_by(KnownEmailRow.written_at.desc()).limit(limit))).scalars())
