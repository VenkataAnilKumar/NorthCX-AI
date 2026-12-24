"""The email channel an admin sets up in the app: a mailbox the server reads itself, and the mail server it answers through.

The addresses are kept with the other settings and the password in the vault, sealed with NORTHCX_MASTER_KEY. The mailbox is opened read-only, so nothing
in it is moved, marked or deleted. Only mail that arrives after the mailbox was connected is answered: old unread mail stays untouched. When NORTHCX_EMAIL_FROM
is set, the settings file decides and none of this runs."""
from __future__ import annotations

import asyncio
import imaplib
import logging
import re
import smtplib
import ssl
import time
import uuid
from typing import Any, Awaitable, Callable
from urllib.parse import quote

from ..budget_settings import SettingsRepo
from ..catalog import AgentUnavailable, as_provider
from ..crawler import private_address, system_resolver
from ..outbox import OutboxMessage
from ..residency import Policy, flow
from ..tenancy import DEFAULT_TENANT, current_tenant
from ..vault import Vault, VaultError
from .email import ADDRESS_RE, EmailChannel, EmailConfig, EmailNotifier, EmailParseError, EmailRepo, SmtpSender

log = logging.getLogger("northcx.mailbox")
SETTINGS, STATE, SECRET = "channel_email", "channel_email_state", "channel_email_password"
EVERY = 30.0
PER_PASS = 10        # the rest waits for the next pass
KEEP_TRYING = 24 * 3600.0  # how long a message that cannot be answered is tried again, while newer ones go ahead
MAX_WAITING = 100    # with this many waiting something is wrong for all of them: nothing new is taken until it is put right
MAX_BYTES = 10 * 1024 * 1024
TIMEOUT = 15.0
HOST_RE = re.compile(r"^(?=.{1,253}$)[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)*$")


class MailboxError(Exception):
    """Something an admin can put right. The message says what to do, and never holds the password."""

    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


class _Refused(imaplib.IMAP4.error):
    pass


def _explain(host: str, port: int, e: Exception) -> MailboxError:
    if isinstance(e, (smtplib.SMTPAuthenticationError, _Refused)):
        return MailboxError(400, f"{host} refused the user name or password. Check both. If the account uses two-step sign-in, make an app password and use that.")
    if isinstance(e, ssl.SSLCertVerificationError):
        return MailboxError(400, f"The certificate of {host} is for another name, has ended or is not trusted. Use the server name your mail provider gives.")
    if isinstance(e, ssl.SSLError):
        return MailboxError(400, f"{host} did not offer a safe connection on port {port}. Check the server name and the port.")
    if isinstance(e, (TimeoutError, ConnectionError, OSError)) and not isinstance(e, smtplib.SMTPException):
        return MailboxError(400, f"{host} did not answer on port {port}. Check the server name and the port.")
    return MailboxError(400, f"{host} did not accept the connection on port {port} ({type(e).__name__}). Check the server name and the port.")


class MailServer:
    """What is said to the mail servers. Every connection is encrypted: from the start on ports 993 and 465, and by STARTTLS on any other."""

    @staticmethod
    def _open(cfg: dict[str, Any], password: str) -> imaplib.IMAP4:
        context = ssl.create_default_context()
        if cfg["imapPort"] == 993:
            conn: imaplib.IMAP4 = imaplib.IMAP4_SSL(cfg["imapHost"], cfg["imapPort"], ssl_context=context, timeout=TIMEOUT)
        else:
            conn = imaplib.IMAP4(cfg["imapHost"], cfg["imapPort"], timeout=TIMEOUT)
        try:
            if cfg["imapPort"] != 993:
                conn.starttls(context)
            try:
                conn.login(cfg["username"], password)
            except imaplib.IMAP4.abort:
                raise
            except imaplib.IMAP4.error as e:
                raise _Refused(str(e)) from e
        except BaseException:
            conn.shutdown()
            raise
        return conn

    @staticmethod
    def _position(conn: imaplib.IMAP4) -> tuple[int, int]:
        """The mailbox's own number, which changes if the mail server rebuilds it, and the number its next message will get."""
        _, data = conn.status("INBOX", "(UIDVALIDITY UIDNEXT)")
        text = (data[0] or b"").decode("ascii", "replace")
        validity, following = re.search(r"UIDVALIDITY (\d+)", text), re.search(r"UIDNEXT (\d+)", text)
        if not validity or not following:
            raise imaplib.IMAP4.abort("the server did not say where its new mail starts")
        return int(validity[1]), int(following[1])

    def _start(self, cfg: dict[str, Any], password: str) -> tuple[int, int]:
        with self._open(cfg, password) as conn:
            return self._position(conn)

    def _new(self, cfg: dict[str, Any], password: str, state: dict[str, Any]) -> tuple[int, int, list[tuple[int, bytes | None]]]:
        with self._open(cfg, password) as conn:
            validity, following = self._position(conn)
            if validity != state["validity"]:
                return validity, following, []
            conn.select("INBOX", readonly=True)
            uids = [uid for uid, _ in state["waiting"]][:PER_PASS]
            if len(state["waiting"]) < MAX_WAITING:
                _, found = conn.uid("SEARCH", f"UID {state['last'] + 1}:*")
                uids += sorted(u for u in map(int, (found[0] or b"").split()) if u > state["last"])[:PER_PASS]  # "n:*" always names the newest message, also an old one
            return validity, following, [(uid, self._message(conn, uid)) for uid in uids]

    @staticmethod
    def _message(conn: imaplib.IMAP4, uid: int) -> bytes | None:
        """The whole message, or None when it is too large to read or gone."""
        _, sized = conn.uid("FETCH", str(uid), "(RFC822.SIZE)")
        size = re.search(rb"RFC822\.SIZE (\d+)", b" ".join(p if isinstance(p, bytes) else p[0] for p in sized if p))
        if not size or int(size[1]) > MAX_BYTES:
            return None
        _, parts = conn.uid("FETCH", str(uid), "(BODY.PEEK[])")
        return next((p[1] for p in parts if isinstance(p, tuple)), None)

    async def start(self, cfg: dict[str, Any], password: str) -> tuple[int, int]:
        try:
            return await asyncio.to_thread(self._start, cfg, password)
        except (imaplib.IMAP4.error, OSError) as e:
            raise _explain(cfg["imapHost"], cfg["imapPort"], e) from e

    async def new(self, cfg: dict[str, Any], password: str, state: dict[str, Any]) -> tuple[int, int, list[tuple[int, bytes | None]]]:
        try:
            return await asyncio.to_thread(self._new, cfg, password, state)
        except (imaplib.IMAP4.error, OSError) as e:
            raise _explain(cfg["imapHost"], cfg["imapPort"], e) from e

    @staticmethod
    def sender(cfg: dict[str, Any], password: str) -> SmtpSender:
        scheme = "smtps" if cfg["smtpPort"] == 465 else "smtp+starttls"
        return SmtpSender(f"{scheme}://{quote(cfg['username'], safe='')}:{quote(password, safe='')}@{cfg['smtpHost']}:{cfg['smtpPort']}", TIMEOUT)

    async def check_sending(self, cfg: dict[str, Any], password: str) -> None:
        try:
            await asyncio.to_thread(self.sender(cfg, password).check)
        except (smtplib.SMTPException, OSError) as e:
            raise _explain(cfg["smtpHost"], cfg["smtpPort"], e) from e


def _validate(data: dict[str, Any]) -> dict[str, Any]:
    cfg = {k: v.strip() if isinstance(v, str) else v for k, v in data.items()}
    cfg["address"] = cfg["address"].lower()
    if not ADDRESS_RE.match(cfg["address"]):
        raise MailboxError(400, "Enter the full email address, such as support@example.com.")
    if re.search(r"[\r\n]", cfg["fromName"]):
        raise MailboxError(400, "The name customers see must fit on one line.")
    if not cfg["username"].isascii() or not cfg["username"].isprintable():
        raise MailboxError(400, "The user name has a letter or sign that mail servers do not take.")
    for key in ("imapHost", "smtpHost"):
        cfg[key] = cfg[key].lower()
        if not HOST_RE.match(cfg[key]):
            raise MailboxError(400, f"'{cfg[key]}' is not a server name. It looks like mail.example.com, without https:// or a port.")
    return cfg


def _account(cfg: dict[str, Any]) -> list[Any]:
    """Where the password goes. It is asked for again when any of this changes, so nobody can send a stored password to another server."""
    return [cfg[k] for k in ("username", "imapHost", "imapPort", "smtpHost", "smtpPort")]


class Mailbox:
    def __init__(self, settings: SettingsRepo, vault: Vault, repo: EmailRepo, private_hosts: set[str], policy: Policy | None = None, server: MailServer | None = None,
                 resolver: Callable[[str, int], Awaitable[list[str]]] = system_resolver):
        self.settings, self.vault, self.repo, self.private_hosts, self.policy = settings, vault, repo, private_hosts, policy
        self.server, self.resolver = server or MailServer(), resolver
        self.runtime: Any = None  # set by the server, with the agents
        self.agents: Any = None

    # ---- what the admin does ----
    async def get(self) -> dict[str, Any] | None:
        return await self.settings.get(SETTINGS)

    async def state(self) -> dict[str, Any]:
        return await self.settings.get(STATE) or {}

    def _ready(self) -> None:
        if current_tenant() != DEFAULT_TENANT:
            raise MailboxError(501, "Email cannot be set up in the app when several organizations share the server. Ask whoever runs it.")
        if not self.vault.enabled:
            raise MailboxError(501, "Passwords cannot be stored yet. Add NORTHCX_MASTER_KEY to the server's settings and restart it.")

    async def _stored(self) -> dict[str, Any]:
        self._ready()
        cfg = await self.get()
        if cfg is None:
            raise MailboxError(404, "Email is not set up.")
        return cfg

    async def _password(self) -> str:
        try:
            password = await self.vault.get(DEFAULT_TENANT, SECRET)
        except VaultError as e:
            raise MailboxError(409, "The saved password cannot be opened, because NORTHCX_MASTER_KEY changed. Enter the password again.") from e
        if password is None:
            raise MailboxError(409, "The password is missing. Enter it again.")
        return password

    async def _check_host(self, host: str, port: int) -> None:
        if host not in self.private_hosts:
            try:
                addresses = await self.resolver(host, port)
            except OSError:
                raise MailboxError(400, f"There is no server called {host}. Check the spelling.") from None
            if not addresses or any(private_address(a) for a in addresses):
                raise MailboxError(400, f"{host} is inside a private network. If that is right, whoever runs the server adds it to NORTHCX_MAIL_PRIVATE_HOSTS.")
        if self.policy is not None and self.policy.strict and flow("Email", "outbound", host, "", self.policy)["status"] != "ok":
            raise MailboxError(400, f"The data location rules of this server do not allow {host}. Whoever runs the server can add it to the residency file.")

    async def _check_agent(self, agent_id: str) -> None:
        try:
            if await as_provider(self.agents).get(agent_id, "production", "") is not None:
                return
        except AgentUnavailable:
            pass
        raise MailboxError(400, f"The agent '{agent_id}' has no live version. Make one live first, or choose another agent.")

    async def save(self, data: dict[str, Any], password: str | None, by: str) -> dict[str, Any]:
        """Signs in to both servers first: settings that do not work are not saved."""
        self._ready()
        cfg, before = _validate(data), await self.get()
        moved = before is None or _account(before) != _account(cfg)
        if not password:
            if moved:
                raise MailboxError(400, "Enter the password. It is asked for again when the user name or a server changes.")
            password = await self._password()
        if not password.isascii() or not password.isprintable():
            raise MailboxError(400, "The password has a letter or sign that mail servers do not take, such as an accent. Make an app password and use that.")
        await self._check_agent(cfg["agent"])
        await self._check_host(cfg["imapHost"], cfg["imapPort"])
        await self._check_host(cfg["smtpHost"], cfg["smtpPort"])
        validity, following = await self.server.start(cfg, password)
        await self.server.check_sending(cfg, password)
        await self.vault.put(DEFAULT_TENANT, SECRET, password, by)
        cfg |= {"enabled": True if before is None else before["enabled"], "savedBy": by, "savedAt": time.time()}
        state = await self.state()
        if moved or state.get("validity") != validity:
            state = self._from_now(validity, following)
        await self.settings.put(STATE, {**state, "problem": None, "notice": None}, by)
        await self.settings.put(SETTINGS, cfg, by)  # last: from here on the mailbox is read
        return cfg

    @staticmethod
    def _from_now(validity: int, following: int) -> dict[str, Any]:
        """`waiting` holds the messages that could not be answered yet, each with when that was first tried. `start` names this run of reading."""
        return {"start": uuid.uuid4().hex, "validity": validity, "last": following - 1, "waiting": [], "skipped": 0, "checkedAt": time.time(), "problem": None, "notice": None}

    async def switch(self, enabled: bool, by: str) -> dict[str, Any]:
        """Switched on again, it starts with the mail that arrives from then on."""
        cfg = await self._stored()
        if enabled and not cfg["enabled"]:
            validity, following = await self.server.start(cfg, await self._password())
            await self.settings.put(STATE, self._from_now(validity, following), by)
        cfg["enabled"] = enabled
        await self.settings.put(SETTINGS, cfg, by)
        return cfg

    async def remove(self) -> None:
        await self._stored()
        await self.settings.delete(SETTINGS)
        await self.settings.delete(STATE)
        await self.vault.delete(DEFAULT_TENANT, SECRET)

    async def sender(self, even_if_off: bool = False) -> tuple[SmtpSender, dict[str, Any]]:
        cfg = await self._stored()
        if not cfg["enabled"] and not even_if_off:
            raise MailboxError(409, "Email is switched off.")
        return self.server.sender(cfg, await self._password()), cfg

    # ---- answering ----
    @staticmethod
    def _config(cfg: dict[str, Any]) -> EmailConfig:
        return EmailConfig(cfg["address"], cfg["agent"], from_name=cfg["fromName"])

    async def deliver(self, message: OutboxMessage) -> None:
        """Sends what belongs to an email conversation. While email is off it fails, so the outbox keeps the message and tries again."""
        if await self.repo.get_session(message.session_id) is None:
            return
        sender, cfg = await self.sender()
        await EmailNotifier(self.repo, sender, self._config(cfg)).deliver(message)

    async def tick(self) -> None:
        """One look at the mailbox. A message that cannot be answered now is tried again on later passes, for a day."""
        cfg = await self.get()
        if cfg is None or not cfg["enabled"]:
            return
        state = await self.state()
        try:
            validity, following, mails = await self.server.new(cfg, await self._password(), state)
        except MailboxError as e:
            await self._keep({**state, "problem": str(e), "checkedAt": time.time()})
            return
        if validity != state["validity"]:
            log.warning("the mail server rebuilt the mailbox; reading continues with new mail")
            await self._keep({**self._from_now(validity, following), "start": state["start"], "skipped": state["skipped"] + len(state["waiting"]),
                              "notice": "The mail server rebuilt this mailbox. Check it for customers' mail that was not answered, then save these settings again."})
            return
        state |= {"checkedAt": time.time(), "problem": None}
        channel = EmailChannel(self.runtime, self.agents, self.repo, self._config(cfg))
        waiting = dict(state["waiting"])
        for uid, raw in mails:
            since = waiting.pop(uid, time.time())
            try:
                if raw is None:
                    raise EmailParseError("larger than 10 MB, or no longer there")
                await channel.receive(raw)
            except EmailParseError as e:
                log.warning("message %s in the mailbox was skipped: %s", uid, e)
                state["skipped"] += 1
            except Exception:
                log.exception("message %s in the mailbox could not be answered", uid)
                if time.time() - since < KEEP_TRYING:
                    waiting[uid] = since  # at the end, so the others get their turn first
                else:
                    state["skipped"] += 1
            state |= {"last": max(uid, state["last"]), "waiting": [list(w) for w in waiting.items()]}
            if not await self._keep(state):
                return
        await self._keep(state)

    async def _keep(self, state: dict[str, Any]) -> bool:
        """Saves where reading got to. False when an admin switched email off or connected another mailbox meanwhile."""
        cfg = await self.get()
        if cfg is None or not cfg["enabled"] or (await self.state()).get("start") != state["start"]:
            return False
        await self.settings.put(STATE, state, "system")
        return True

    async def flows(self) -> list[dict[str, Any]]:
        """Where customers' mail goes, for the data location report."""
        cfg = await self.get()
        if cfg is None or not cfg["enabled"]:
            return []
        return [flow(f"Email ({what})", "outbound", cfg[key], "Customers' messages and replies", self.policy) for what, key in (("reading", "imapHost"), ("sending", "smtpHost"))]
