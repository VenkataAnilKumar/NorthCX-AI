"""Connections to MCP servers (Phase 2, WP 2.3): what the operator sets up, approves and switches off.

A connection is a name (the prefix of its tools), the server's address, an optional credential (the name of a tool secret), whether the operator trusts
the server, whether it is switched on, and the tool definitions the operator approved. Approval stores the definitions, so start-up needs no network and
agents always see exactly what was approved, whatever the server offers later. Every call checks, through a gate, that the connection is still on, that the
tool is still the approved one, and that the server still describes it the same way (asked at most every half minute), so a switched-off or changed connection
stops agents that were built earlier.

The server may be any public address, or one the settings file names. Its access token is kept in the vault when an admin enters it in the app, or comes from
the settings file by name.

Connections belong to the operator's own tenant for now: in the multi-tenant preview the tool registry is shared by every tenant, so a tenant other than
the default is refused (fail closed) until each tenant has its own."""
from __future__ import annotations

import asyncio
import logging
import re
import secrets as _secrets
import time
from dataclasses import asdict, dataclass, field, replace
from typing import Any, Protocol
from urllib.parse import urlsplit

from .agent import tool_fingerprint
from .budget_settings import InMemorySettings, SettingsRepo
from .crawler import system_resolver
from .hosts import HostRefused, Resolver, check_host
from .mcp_client import McpClient, McpError, McpToolInfo
from .mcp_source import CONNECTION_NAME, McpSource
from .residency import Policy, flow
from .secrets import SecretStore
from .tenancy import DEFAULT_TENANT, TENANT
from .vault import Vault, VaultError

SECRET_NAME = re.compile(r"[a-z][a-z0-9_]{1,39}")
TOKEN = re.compile(r"[\x21-\x7e]{1,4000}")  # printable, no spaces
LOCAL = ("localhost", "127.0.0.1", "::1")
ASK_AGAIN = 30.0  # seconds a server's list of tools is trusted before it is asked again
log = logging.getLogger("northcx.mcp")


class McpConnectionError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


@dataclass
class McpConnection:
    id: str
    name: str
    url: str
    trusted: bool = False
    secret: str | None = None
    enabled: bool = True
    approved: list[dict[str, Any]] = field(default_factory=list)  # the approved tool definitions (McpToolInfo as a dict)
    created_by: str = ""
    created_at: float = 0.0
    updated_by: str = ""
    updated_at: float = 0.0


class McpConnectionRepo(Protocol):
    async def save(self, c: McpConnection) -> None: ...
    async def get(self, connection_id: str) -> McpConnection | None: ...
    async def get_by_name(self, name: str) -> McpConnection | None: ...
    async def list(self) -> list[McpConnection]: ...
    async def delete(self, connection_id: str) -> bool: ...


class InMemoryMcpConnections:
    def __init__(self) -> None:
        self._items: dict[str, McpConnection] = {}

    async def save(self, c: McpConnection) -> None:
        self._items[c.id] = replace(c)

    async def get(self, connection_id: str) -> McpConnection | None:
        c = self._items.get(connection_id)
        return replace(c) if c else None

    async def get_by_name(self, name: str) -> McpConnection | None:
        return next((replace(c) for c in self._items.values() if c.name == name), None)

    async def list(self) -> list[McpConnection]:
        return sorted((replace(c) for c in self._items.values()), key=lambda c: c.name)

    async def delete(self, connection_id: str) -> bool:
        return self._items.pop(connection_id, None) is not None


def visible_catalog(catalog: dict[str, Any]) -> dict[str, Any]:
    """The tool catalogue as the current tenant may see it: the operator's MCP tools and shop are not listed to any other tenant."""
    if TENANT.get() == DEFAULT_TENANT:
        return catalog
    return {**catalog, "tools": [t for t in catalog["tools"] if t["source"] not in ("mcp", "shop")]}


def _infos(c: McpConnection) -> list[McpToolInfo]:
    return [McpToolInfo(**d) for d in c.approved]


class McpConnections:
    def __init__(self, repo: McpConnectionRepo | None, registry: Any, allowed_hosts: set[str], secrets: SecretStore, *, transport: Any = None, limiter: Any = None,
                 vault: Vault | None = None, settings: SettingsRepo | None = None, private_hosts: set[str] | None = None, policy: Policy | None = None,
                 resolver: Resolver = system_resolver):
        self.repo = repo or InMemoryMcpConnections()
        self.vault, self.settings, self.policy, self.resolver = vault or Vault(), settings or InMemorySettings(), policy, resolver
        self.private_hosts = {h.lower().split(":")[0] for h in allowed_hosts} | (private_hosts or set())  # reachable even inside a private network
        self._offered: dict[str, tuple[float, dict[str, McpToolInfo]]] = {}  # connection id to when the server was asked, and what it offered
        self.registry, self.allowed_hosts, self.secrets, self.transport, self.limiter = registry, allowed_hosts, secrets, transport, limiter
        self._synced: dict[str, tuple[float, str]] = {}  # connection id to (when it last changed, its name) as of the last registration

    # ---- building blocks ----
    @staticmethod
    def _only_here() -> None:
        if TENANT.get() != DEFAULT_TENANT:
            raise McpConnectionError(501, "MCP connections are not available to tenants in the multi-tenant preview yet. Ask the operator.")

    @staticmethod
    def _token_name(c: McpConnection) -> str:
        return f"mcp_{c.id}"

    def _client(self, c: McpConnection, token: str | None = None) -> McpClient:
        async def prepare() -> str | None:
            parts = urlsplit(c.url)
            try:
                await check_host((parts.hostname or "").lower(), parts.port or 443, name=c.name, direction="both", private_hosts=self.private_hosts, policy=self.policy,
                                 resolver=self.resolver)
            except HostRefused as e:
                raise McpError(str(e)) from None
            if token is not None or c.secret != self._token_name(c):
                return token
            try:
                saved = await self.vault.get(DEFAULT_TENANT, self._token_name(c))
            except VaultError:
                raise McpError(f"The access token of '{c.name}' cannot be opened, because NORTHCX_MASTER_KEY changed or is missing. An admin has to enter the token again.") from None
            if saved is None:
                raise McpError(f"The access token of '{c.name}' is missing. An admin has to enter it again.")
            return saved

        host = (urlsplit(c.url).hostname or "").lower()
        reachable = self.allowed_hosts if host in LOCAL else self.allowed_hosts | {host}  # this machine itself only when the settings file says so
        try:
            return McpClient(c.name, c.url, reachable, secret=c.secret, transport=self.transport, limiter=self.limiter, prepare=prepare)
        except McpError as e:
            raise McpConnectionError(400, str(e)) from None

    def _gate(self, connection_id: str):
        async def gate(name: str, info: McpToolInfo, trusted: bool) -> None:
            c = await self.repo.get(connection_id)
            if c is None or not c.enabled:
                raise McpError("This connection is switched off. Ask the operator to switch it on.")
            if c.trusted != trusted or info not in _infos(c):
                raise McpError("This tool changed since it was approved, or was withdrawn. Ask the operator to approve it again, then publish the agent again.")
            if await self._now(c, info.name) != info:
                raise McpError("The system changed this action since it was allowed, so it is stopped until an admin allows it again. Offer to pass the customer to a person.")
        return gate

    async def _now(self, c: McpConnection, tool: str) -> McpToolInfo | None:
        """How the server describes this tool now. Asked at most every half minute; what is wrong is kept for the admin to see."""
        asked, offered = self._offered.get(c.id, (0.0, {}))
        if not asked or time.monotonic() - asked > ASK_AGAIN:
            try:
                offered = {t.name: t for t in await self._client(c).list_tools(self.secrets)}
            except McpError as e:
                await self._note(c, str(e))
                raise
            self._offered[c.id] = (time.monotonic(), offered)
            changed = [i["name"].replace("_", " ") for i in c.approved if offered.get(i["name"]) != McpToolInfo(**i)]
            await self._note(c, f"The system changed or withdrew an action: {', '.join(changed)}. Agents cannot use it until you allow it again." if changed else None)
        return offered.get(tool)

    async def problem(self, c: McpConnection) -> str | None:
        return (await self.settings.get(f"mcp_state_{c.id}") or {}).get("problem")

    async def _note(self, c: McpConnection, problem: str | None) -> None:
        if problem != await self.problem(c):
            await self.settings.put(f"mcp_state_{c.id}", {"problem": problem, "at": time.time()}, "server")

    async def token_saved(self, c: McpConnection) -> dict[str, Any] | None:
        """When the access token was entered in the app and by whom; None when it was not. Never the token."""
        if c.secret != self._token_name(c):
            return None
        return next((s for s in await self.vault.names(DEFAULT_TENANT) if s["name"] == c.secret), None)

    async def flows(self) -> list[dict[str, Any]]:
        """Where data goes, for the report on data locations. Hosts named in the settings file are already in it."""
        listed = {h.lower().split(":")[0] for h in self.allowed_hosts}
        hosts = [(c.name, (urlsplit(c.url).hostname or "").lower()) for c in await self.repo.list()]
        return [flow(f"System ({name})", "both", host, "what agents send to the actions of this system, and its answers", self.policy) for name, host in hosts if host not in listed]

    def _source(self, c: McpConnection) -> McpSource:
        return McpSource(c.name, self._client(c), trusted=c.trusted, secrets=self.secrets, gate=self._gate(c.id))

    async def _sync(self, c: McpConnection) -> None:
        """Make the registry hold exactly the approved tools of this connection (none when it is switched off)."""
        self.registry.remove_tools("mcp", f"{c.name}__")
        self._synced.pop(c.id, None)
        if c.enabled and c.approved:
            self.registry.add_tools("mcp", await self._source(c).tools_from(_infos(c)))
        self._synced[c.id] = (c.updated_at, c.name)

    async def load(self) -> None:
        """Register the approved tools of every connection from the stored definitions, without asking any server, and drop those of connections that are gone. Run at
        start-up and then every half minute, so a change made through another server process is picked up. A connection that cannot be built is left out and logged, never half-registered."""
        present = set()
        for c in await self.repo.list():
            present.add(c.id)
            if self._synced.get(c.id, (None, ""))[0] == c.updated_at:
                continue
            try:
                await self._sync(c)
            except Exception as e:  # noqa: BLE001
                self.registry.remove_tools("mcp", f"{c.name}__")
                log.warning("MCP connection '%s' was not registered: %s", c.name, e)
        for gone in set(self._synced) - present:
            self.registry.remove_tools("mcp", f"{self._synced.pop(gone)[1]}__")

    async def keep_current(self, every: float = 30.0) -> None:
        while True:
            try:
                await self.load()
            except Exception as e:  # noqa: BLE001  (the database was unreachable: try again)
                log.warning("MCP connections could not be reloaded: %s", e)
            await asyncio.sleep(every)

    async def _get(self, connection_id: str) -> McpConnection:
        self._only_here()
        c = await self.repo.get(connection_id)
        if c is None:
            raise McpConnectionError(404, "Unknown connection")
        return c

    # ---- what the operator does ----
    async def list(self) -> list[McpConnection]:
        self._only_here()
        return await self.repo.list()

    async def get(self, connection_id: str) -> McpConnection:
        return await self._get(connection_id)

    async def create(self, name: str, url: str, secret: str | None, trusted: bool, by: str, *, token: str | None = None) -> McpConnection:
        """Asks the server for its tools first: one that does not answer is not saved."""
        self._only_here()
        if not CONNECTION_NAME.fullmatch(name or ""):
            raise McpConnectionError(400, "A connection name is 1 to 24 lowercase letters, digits or hyphens.")
        if await self.repo.get_by_name(name):
            raise McpConnectionError(409, f"There is already a connection named '{name}'.")
        now = time.time()
        c = McpConnection(_secrets.token_hex(8), name, url, trusted, None, True, [], by, now, by, now)
        self._check_secret(secret)
        c.secret = secret
        if token is not None:
            self._check_token(token, secret)
            c.secret = self._token_name(c)
        await self._try(c, token)
        if token is not None:
            await self.vault.put(DEFAULT_TENANT, self._token_name(c), token, by)
        await self.repo.save(c)
        return c

    async def _try(self, c: McpConnection, token: str | None) -> None:
        try:
            await self._client(c, token).list_tools(self.secrets)
        except McpError as e:
            raise McpConnectionError(400, str(e)) from None

    def _check_token(self, token: str, secret: str | None) -> None:
        if secret is not None:
            raise McpConnectionError(400, "Give either an access token or the name of a secret, not both.")
        if not self.vault.enabled:
            raise McpConnectionError(501, "Access tokens cannot be stored yet. Add NORTHCX_MASTER_KEY to the server's settings and restart it.")
        if not TOKEN.fullmatch(token):
            raise McpConnectionError(400, "The access token has a space or a sign that a token never has. Copy it again.")

    def _check_secret(self, secret: str | None) -> None:
        if secret is None:
            return
        if not SECRET_NAME.fullmatch(secret) or secret not in self.secrets.names():
            raise McpConnectionError(400, f"The secret '{secret}' is not configured. Set NORTHCX_SECRET_{secret.upper()} for the server first.")

    async def update(self, connection_id: str, by: str, *, trusted: bool | None = None, enabled: bool | None = None, secret: str | None = None, clear_secret: bool = False,
                     token: str | None = None) -> McpConnection:
        """A new access token is tried before it replaces the saved one."""
        c = await self._get(connection_id)
        saved = c.secret == self._token_name(c)
        if trusted is not None:
            c.trusted = trusted
        if enabled is not None:
            c.enabled = enabled
        if clear_secret:
            c.secret = None
        elif secret is not None:
            self._check_secret(secret)
            c.secret = secret
        if token is not None:
            self._check_token(token, secret)
            c.secret = self._token_name(c)
            await self._try(c, token)
            await self.vault.put(DEFAULT_TENANT, self._token_name(c), token, by)
        elif saved and c.secret != self._token_name(c):
            await self.vault.delete(DEFAULT_TENANT, self._token_name(c))
        self._offered.pop(c.id, None)
        c.updated_by, c.updated_at = by, time.time()
        await self.repo.save(c)
        await self._sync(c)
        return c

    async def delete(self, connection_id: str) -> McpConnection:
        c = await self._get(connection_id)
        await self.repo.delete(connection_id)
        await self.vault.delete(DEFAULT_TENANT, self._token_name(c))
        await self.settings.delete(f"mcp_state_{c.id}")
        self._offered.pop(connection_id, None)
        self.registry.remove_tools("mcp", f"{c.name}__")
        self._synced.pop(connection_id, None)
        return c

    async def review(self, connection_id: str) -> dict[str, Any]:
        """Ask the server what it offers now, for the operator to look at. Each tool carries the fingerprint to send back when approving it."""
        c = await self._get(connection_id)
        source = self._source(c)
        try:
            tools = await source.review()
        except McpError as e:
            raise McpConnectionError(502, str(e)) from None
        pinned = {t.name: tool_fingerprint(t) for t in await self._source(c).tools_from(_infos(c))}
        return {"tools": [{"name": t.name, "serverName": source.offered[t.name].name, "description": t.description, "inputs": list(t.spec()["input_schema"].get("properties", {})),
                           "access": "reads" if t.effect == "read" else "changes", "fingerprint": tool_fingerprint(t), "approved": pinned.get(t.name) == tool_fingerprint(t),
                           "changed": t.name in pinned and pinned[t.name] != tool_fingerprint(t)}
                          for t in tools],
                "skipped": [{"name": n, "reason": why} for n, why in source.skipped]}

    async def approve(self, connection_id: str, chosen: dict[str, str], by: str) -> McpConnection:
        """Approve exactly these tools, each with the fingerprint the operator saw. If the server changed a tool since, nothing is approved."""
        c = await self._get(connection_id)
        source = self._source(c)
        try:
            tools = {t.name: t for t in await source.review()}
        except McpError as e:
            raise McpConnectionError(502, str(e)) from None
        for name, seen in chosen.items():
            if name not in tools:
                raise McpConnectionError(400, f"The server does not offer '{name}' (any more). Review the tools again.")
            if tool_fingerprint(tools[name]) != seen:
                raise McpConnectionError(409, f"'{name}' changed since you looked at it. Review the tools again before approving.")
        c.approved = [asdict(source.offered[n]) for n in sorted(chosen)]
        self._offered.pop(c.id, None)
        await self._note(c, None)
        c.updated_by, c.updated_at = by, time.time()
        await self.repo.save(c)
        await self._sync(c)
        return c

    async def check(self, connection_id: str) -> dict[str, Any]:
        """Whether the server still offers what was approved: added, changed and removed tools."""
        c = await self._get(connection_id)
        source = McpSource(c.name, self._client(c), trusted=c.trusted, secrets=self.secrets,
                           approved={t.name: tool_fingerprint(t) for t in await self._source(c).tools_from(_infos(c))})
        try:
            await source.discover()
        except McpError as e:
            return {"reachable": False, "message": str(e), "added": [], "changed": [], "removed": []}
        ch = source.changes
        return {"reachable": True, "message": None, "added": ch.added, "changed": ch.changed, "removed": ch.removed}
