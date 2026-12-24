"""SMS and WhatsApp set up in the app by an admin, instead of in the settings file.

The service (Twilio for texts, Meta for WhatsApp) sends each customer message to a public address of this server and signs it; replies go out through the
service's API. Before anything is saved the service is asked whether the values are right. The settings are read again for every message, so a change or switching
off works at once and in every running copy of the server. The secrets are in the vault.
"""
from __future__ import annotations

import hashlib
import hmac
import re
import secrets as random
import time
from typing import Any

import httpx

from ..budget_settings import SettingsRepo
from ..catalog import AgentUnavailable, as_provider
from ..outbox import OutboxMessage
from ..residency import Policy, flow
from ..tenancy import DEFAULT_TENANT, current_tenant
from ..vault import Vault, VaultError
from .sms import SmsChannel, SmsConfig, SmsNotifier, SmsRepo, SmsSendError, TwilioProvider, valid_number
from .whatsapp import WhatsAppChannel, WhatsAppNotifier, WhatsAppProvider

HOST_NAME = re.compile(r"(?=.{4,253}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+")
SECRET = re.compile(r"[\x21-\x7e]{1,2000}")  # printable, no spaces


class PhoneError(Exception):
    """Something an admin can put right. The message says what to do, and never holds a secret."""

    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


def _public(address: str) -> str:
    """Where the service sends messages. Its signature covers this address, so it must be exact; both services want https on the usual port."""
    host = address.lower().removeprefix("https://").removesuffix("/")
    if not HOST_NAME.fullmatch(host) or host.replace(".", "").isdigit():
        raise PhoneError(400, "The public address looks like https://hooks.example.com: https, a name, and nothing after it.")
    return f"https://{host}"


class PhoneSetup:
    """What SMS and WhatsApp have in common. `secret_names` are the secrets the admin enters."""
    name = label = service = host = path = prefix = ""
    secret_names: dict[str, str] = {}

    def __init__(self, settings: SettingsRepo, vault: Vault, repo: SmsRepo, policy: Policy | None = None, transport: httpx.AsyncBaseTransport | None = None):
        self.settings, self.vault, self.repo, self.policy = settings, vault, repo, policy
        self.http = httpx.AsyncClient(timeout=10.0, follow_redirects=False, transport=transport)
        self.runtime: Any = None  # set by the server, with the agents
        self.agents: Any = None
        self._built: tuple[float, SmsChannel] | None = None

    # ---- what differs ----
    def _validate(self, data: dict[str, Any]) -> dict[str, Any]:
        raise NotImplementedError

    async def _look_up(self, cfg: dict[str, Any], secret: dict[str, str]) -> dict[str, Any]:
        """Asks the service whether the values are right, and returns what it adds to the settings."""
        raise NotImplementedError

    def _channel(self, cfg: dict[str, Any], secret: dict[str, str]) -> SmsChannel:
        raise NotImplementedError

    def _notifier(self, channel: SmsChannel) -> SmsNotifier | WhatsAppNotifier:
        raise NotImplementedError

    # ---- what the admin does ----
    async def get(self) -> dict[str, Any] | None:
        return await self.settings.get(f"channel_{self.name}")

    async def enabled(self) -> bool:
        cfg = await self.get()
        return cfg is not None and cfg["enabled"]

    async def problem(self) -> str | None:
        return (await self.settings.get(f"channel_{self.name}_state") or {}).get("problem")

    def _ready(self) -> None:
        if current_tenant() != DEFAULT_TENANT:
            raise PhoneError(501, f"{self.label} cannot be set up in the app when several organizations share the server. Ask whoever runs it.")
        if not self.vault.enabled:
            raise PhoneError(501, "Secrets cannot be stored yet. Add NORTHCX_MASTER_KEY to the server's settings and restart it.")

    async def _stored(self) -> dict[str, Any]:
        self._ready()
        cfg = await self.get()
        if cfg is None:
            raise PhoneError(404, f"{self.label} is not set up.")
        return cfg

    async def _secrets(self) -> dict[str, str]:
        try:
            found = {k: await self.vault.get(DEFAULT_TENANT, f"channel_{self.name}_{k}") for k in self.secret_names}
        except VaultError as e:
            raise PhoneError(409, "The saved secrets cannot be opened, because NORTHCX_MASTER_KEY changed. Enter them again.") from e
        if None in found.values():
            raise PhoneError(409, "A saved secret is missing. Enter it again.")
        return found  # type: ignore[return-value]

    async def save(self, data: dict[str, Any], entered: dict[str, str | None], by: str) -> dict[str, Any]:
        self._ready()
        cfg, before = {**self._validate(data), "agent": data["agent"], "publicAddress": _public(data["publicAddress"].strip())}, await self.get()
        entered = {k: v.strip() for k, v in entered.items() if v and v.strip()}
        missing = [label for k, label in self.secret_names.items() if k not in entered]
        if missing and (before is None or before["account"] != cfg["account"]):
            raise PhoneError(400, f"Enter the {' and the '.join(missing)}.")
        for k, v in entered.items():
            if not SECRET.fullmatch(v):
                raise PhoneError(400, f"The {self.secret_names[k]} has a space or a sign that it never has. Copy it again.")
        secret = {**(await self._secrets() if missing else {}), **entered}
        await self._check_agent(cfg["agent"])
        if self.policy is not None and self.policy.strict and flow(self.label, "both", self.host, "", self.policy)["status"] != "ok":
            raise PhoneError(400, f"The data location rules of this server do not allow {self.host}. Whoever runs the server can add it to the residency file.")
        try:
            cfg |= await self._look_up(cfg, secret)
        except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError) as e:
            raise PhoneError(502, f"{self.service} could not be asked whether this is right ({type(e).__name__}). Try again.") from None
        for k, v in entered.items():
            await self.vault.put(DEFAULT_TENANT, f"channel_{self.name}_{k}", v, by)
        cfg |= {"enabled": True if before is None else before["enabled"], "savedBy": by, "savedAt": time.time()}
        await self._note(None)
        await self.settings.put(f"channel_{self.name}", cfg, by)
        return cfg

    async def _check_agent(self, agent_id: str) -> None:
        try:
            if await as_provider(self.agents).get(agent_id, "production", "") is not None:
                return
        except AgentUnavailable:
            pass
        raise PhoneError(400, f"There is no agent called '{agent_id}' that is live. Choose another one.")

    async def switch(self, enabled: bool, by: str) -> None:
        await self.settings.put(f"channel_{self.name}", {**await self._stored(), "enabled": enabled}, by)

    async def remove(self) -> None:
        await self._stored()
        await self.settings.delete(f"channel_{self.name}")
        await self.settings.delete(f"channel_{self.name}_state")
        for k in self.secret_names:
            await self.vault.delete(DEFAULT_TENANT, f"channel_{self.name}_{k}")

    # ---- answering ----
    async def channel(self) -> SmsChannel | None:
        """The channel as it is set up now, also while it is switched off; None when it is not set up."""
        cfg = await self.get()
        if cfg is None:
            return None
        if self._built is None or self._built[0] != cfg["savedAt"]:  # kept between messages, because it holds the locks that stop a message being answered twice
            self._built = (cfg["savedAt"], self._channel(cfg, await self._secrets()))
        return self._built[1]

    async def deliver(self, message: OutboxMessage) -> None:
        """Sends what belongs to a conversation of this channel. While it is off this fails, so the outbox keeps the message and tries again."""
        if not message.session_id.startswith(self.prefix) or await self.repo.get_session(message.session_id) is None:
            return
        channel = await self.channel()
        if channel is None or not await self.enabled():
            raise PhoneError(409, f"{self.label} is switched off.")
        try:
            await self._notifier(channel).deliver(message)
        except SmsSendError as e:
            await self._note(f"{self.service} did not take the last reply: {e}. NorthCX tries again.")
            raise
        await self._note(None)

    async def _note(self, problem: str | None) -> None:
        if problem != await self.problem():
            await self.settings.put(f"channel_{self.name}_state", {"problem": problem, "at": time.time()}, "server")

    async def flows(self) -> list[dict[str, Any]]:
        """Where customers' messages go, for the data location report."""
        return [flow(self.label, "both", self.host, "Messages to and from customers, phone numbers", self.policy)] if await self.enabled() else []


class SmsSetup(PhoneSetup):
    name, label, service, host, path, prefix = "sms", "SMS", "Twilio", "api.twilio.com", "/channels/sms/twilio", SmsChannel.PREFIX
    secret_names = {"token": "auth token"}

    def _validate(self, data: dict[str, Any]) -> dict[str, Any]:
        account, number = data["account"].strip(), re.sub(r"[\s().-]", "", data["number"] or "")
        if not re.fullmatch(r"AC[0-9a-fA-F]{32}", account):
            raise PhoneError(400, "The Account SID starts with AC, followed by 32 letters and digits. Twilio shows it on the first page of its console.")
        if not valid_number(number):
            raise PhoneError(400, "Enter the number with its country code, such as +14155550100.")
        return {"account": account, "number": number}

    async def _look_up(self, cfg: dict[str, Any], secret: dict[str, str]) -> dict[str, Any]:
        r = await self.http.get(f"https://{self.host}/2010-04-01/Accounts/{cfg['account']}/IncomingPhoneNumbers.json", params={"PhoneNumber": cfg["number"]},
                                auth=(cfg["account"], secret["token"]))
        if r.status_code in (401, 403, 404):
            raise PhoneError(400, "Twilio refused the Account SID or the auth token. Check both.")
        r.raise_for_status()
        found = next((n for n in r.json()["incoming_phone_numbers"] if n["phone_number"] == cfg["number"]), None)
        if found is None:
            raise PhoneError(400, f"This Twilio account does not have the number {cfg['number']}.")
        if not found["capabilities"].get("sms"):
            raise PhoneError(400, f"The number {cfg['number']} cannot send and receive texts. Choose one that can.")
        return {}

    def _channel(self, cfg: dict[str, Any], secret: dict[str, str]) -> SmsChannel:
        config = SmsConfig(cfg["number"], cfg["agent"], webhook_url=cfg["publicAddress"] + self.path)
        return SmsChannel(self.runtime, self.agents, self.repo, TwilioProvider(cfg["account"], secret["token"], self.http), config)

    def _notifier(self, channel: SmsChannel) -> SmsNotifier:
        return SmsNotifier(self.repo, channel.provider, channel.config)


class WhatsAppSetup(PhoneSetup):
    name, label, service, host, path, prefix = "whatsapp", "WhatsApp", "WhatsApp", "graph.facebook.com", "/channels/whatsapp/meta", WhatsAppChannel.PREFIX
    secret_names = {"token": "access token", "app_secret": "app secret"}
    attachments: Any = None  # set by the server: where customers' files are kept, and what checks them
    scanner: Any = None

    def _validate(self, data: dict[str, Any]) -> dict[str, Any]:
        account = data["account"].strip()
        if not re.fullmatch(r"[0-9]{5,20}", account):
            raise PhoneError(400, "The phone number ID has only digits. Meta shows it next to the number, under WhatsApp, API Setup. It is not the phone number.")
        return {"account": account}

    def _provider(self, cfg: dict[str, Any], secret: dict[str, str]) -> WhatsAppProvider:
        return WhatsAppProvider(secret["token"], secret["app_secret"], cfg["verifyToken"], self.http)

    async def _look_up(self, cfg: dict[str, Any], secret: dict[str, str]) -> dict[str, Any]:
        """Meta checks the app secret too when a request carries a proof made with it."""
        proof = hmac.new(secret["app_secret"].encode(), secret["token"].encode(), hashlib.sha256).hexdigest()
        base = self._provider({"verifyToken": "-"}, secret).base
        r = await self.http.get(f"{base}/{cfg['account']}", params={"fields": "display_phone_number", "appsecret_proof": proof}, headers={"authorization": f"Bearer {secret['token']}"})
        if 400 <= r.status_code < 500 and r.status_code != 429:
            error = r.json()["error"]
            if "appsecret_proof" in str(error.get("message")):
                raise PhoneError(400, "The app secret does not belong to the same Meta app as the access token. Copy it from App settings, Basic.")
            if r.status_code == 401 or error.get("code") == 190:
                raise PhoneError(400, "Meta refused the access token. It may have ended: the one shown under API Setup works for a day. Make a permanent one for a system user.")
            raise PhoneError(400, "Meta does not know this phone number ID, or the access token may not use it. Check both.")
        r.raise_for_status()
        saved = await self.get() or {}  # Meta asks for the verify token once, to see that the address is the admin's. Messages are proved by their signature, not by it
        return {"number": str(r.json()["display_phone_number"]), "verifyToken": saved.get("verifyToken") or random.token_urlsafe(24)}

    def _channel(self, cfg: dict[str, Any], secret: dict[str, str]) -> WhatsAppChannel:
        config = SmsConfig(cfg["account"], cfg["agent"], max_chars=2000)
        return WhatsAppChannel(self.runtime, self.agents, self.repo, self._provider(cfg, secret), config, self.attachments, self.scanner)

    def _notifier(self, channel: SmsChannel) -> WhatsAppNotifier:
        return WhatsAppNotifier(self.repo, channel.provider, channel.config)
