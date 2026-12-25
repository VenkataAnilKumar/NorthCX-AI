"""Postgres store for people."""
from __future__ import annotations

from dataclasses import asdict

from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert as pg_insert

from northcx.db.models import PersonRow
from northcx.db.stores._base import _Base
from northcx.people import Person

FIELDS = tuple(Person.__dataclass_fields__)


def _from(r: PersonRow) -> Person:
    return Person(**{f: getattr(r, f) for f in FIELDS})


class PgPeople(_Base):
    async def list(self) -> list[Person]:
        async with self._ro() as s:
            rows = (await s.execute(select(PersonRow).order_by(PersonRow.asked_at.desc()))).scalars().all()
        return [_from(r) for r in rows]

    async def get(self, person_id: str) -> Person | None:
        async with self._ro() as s:
            r = (await s.execute(select(PersonRow).where(PersonRow.id == person_id))).scalar_one_or_none()
        return _from(r) if r else None

    async def by_user(self, user_id: str) -> Person | None:
        async with self._ro() as s:
            r = (await s.execute(select(PersonRow).where(PersonRow.user_id == user_id))).scalar_one_or_none()
        return _from(r) if r else None

    async def add(self, p: Person) -> bool:
        async with self._sm.begin() as s:
            return (await s.execute(pg_insert(PersonRow).values(**asdict(p)).on_conflict_do_nothing())).rowcount > 0

    async def save(self, p: Person) -> None:
        async with self._sm.begin() as s:  # not when they last used it, which is written on its own
            await s.execute(update(PersonRow).where(PersonRow.id == p.id).values(**{k: v for k, v in asdict(p).items() if k not in ("id", "user_id", "last_used_at")}))

    async def touch(self, person_id: str, at: float) -> None:
        async with self._sm.begin() as s:
            await s.execute(update(PersonRow).where(PersonRow.id == person_id).values(last_used_at=at))
