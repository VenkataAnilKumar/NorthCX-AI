"""Give the people who sign in to the app a role from the command line (needed for the first admin).

    python -m northcx.people_cli list
    python -m northcx.people_cli role EMAIL ROLE
    python -m northcx.people_cli remove EMAIL

Needs NORTHCX_DATABASE_URL. The person has to have opened the app once, so that they are on the list."""
from __future__ import annotations

import argparse
import asyncio
import sys

from .access import AccessControl
from .audit import AuditEntry
from .bootstrap.security import people_from_env
from .db import PgAudit, PgKeys, create_engine, database_url_from_env, migrate
from .groups import GRANTABLE
from .people import Person, PeopleService


async def _find(people: PeopleService, email: str) -> Person:
    found = [p for p in await people.repo.list() if p.email.casefold() == email.strip().casefold()]
    if not found:
        raise ValueError(f"nobody with the address '{email}' has opened the app yet. They sign in and open Inbox once, then try again")
    if len(found) > 1:  # an address can move to another account
        raise ValueError(f"'{email}' belongs to {len(found)} accounts. Use the People tab, which shows each one")
    return found[0]


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="northcx.people_cli")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("list")
    r = sub.add_parser("role")
    r.add_argument("email")
    r.add_argument("role", choices=GRANTABLE)
    sub.add_parser("remove").add_argument("email")
    a = p.parse_args(argv)
    url = database_url_from_env()
    if not url:
        print("error: set NORTHCX_DATABASE_URL", file=sys.stderr)
        return 2
    migrate(url)

    async def go() -> int:
        engine = create_engine(url)
        try:
            access, audit = AccessControl(PgKeys(engine)), PgAudit(engine)
            people = access.people = people_from_env(engine)
            if not people.configured:
                raise ValueError("NORTHCX_APP_SECRET is not set, so nobody signs in without an access key")
            if a.cmd == "list":
                for q in await people.repo.list():
                    print(f"{q.state:<8} {q.role or '-':<16} {q.name:<30} {q.email}")
                return 0
            who = await _find(people, a.email)
            if a.cmd == "role":
                if a.role != "admin":
                    await access.keep_an_admin(who.id)
                who, before = await people.give_role(who.id, a.role, "cli")
                detail = {"role": who.role, "before": before, "person": who.id, "via": "cli"}
                print(f"{who.name} ({who.email}) is now {a.role}.")
            else:
                await access.keep_an_admin(who.id)
                who = await people.remove(who.id, "cli")
                detail = {"role": who.role, "person": who.id, "via": "cli"}
                print(f"Removed {who.name} ({who.email}).")
            await audit.append(AuditEntry(actor="cli", role="admin", action=f"person.{a.cmd}", target=who.name, detail=detail))
            return 0
        except ValueError as e:
            print(f"error: {e}", file=sys.stderr)
            return 1
        finally:
            await engine.dispose()

    return asyncio.run(go())


if __name__ == "__main__":
    sys.exit(main())
