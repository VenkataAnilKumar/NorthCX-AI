"""Which servers a connection set up in the app may reach: public addresses, and the private ones the settings file names (`NORTHCX_PRIVATE_HOSTS`)."""
from __future__ import annotations

from typing import Awaitable, Callable

from .crawler import private_address, system_resolver
from .residency import Policy, flow

Resolver = Callable[[str, int], Awaitable[list[str]]]


class HostRefused(Exception):
    """The message is written for the admin who entered the address."""


async def check_host(host: str, port: int, *, name: str, direction: str, private_hosts: set[str], policy: Policy | None = None, resolver: Resolver = system_resolver) -> None:
    if host not in private_hosts:
        try:
            addresses = await resolver(host, port)
        except OSError:
            raise HostRefused(f"There is no server called {host}. Check the spelling.") from None
        if not addresses or any(private_address(a) for a in addresses):
            raise HostRefused(f"{host} is inside a private network. If that is right, whoever runs the server adds it to NORTHCX_PRIVATE_HOSTS.")
    if policy is not None and policy.strict and flow(name, direction, host, "", policy)["status"] != "ok":
        raise HostRefused(f"The data location rules of this server do not allow {host}. Whoever runs the server can add it to the residency file.")
