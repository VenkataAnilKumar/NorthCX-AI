"""The shop an admin connects in the app, and what agents can do with it: find a customer's order, and refund it.

Three rules hold whatever an agent asks. An order is shown or refunded only when the customer wrote the email address that is on it; the server compares
them, and a wrong pair gets the same answer as an order that does not exist. Every refund waits for a person, unless an admin allowed a total per order
without one. And a refund is made once: it carries a key that is looked for in the shop first."""
from __future__ import annotations

import asyncio
import logging
import re
import time
from decimal import Decimal
from typing import Any, Awaitable, Callable
from urllib.parse import urlsplit

from pydantic import BaseModel, Field

from .access import RateLimiter
from .agent import Tool, ToolContext
from .budget_settings import SettingsRepo
from .crawler import private_address, system_resolver
from .residency import Policy, flow
from .tenancy import DEFAULT_TENANT, current_tenant
from .vault import Vault, VaultError
from .woocommerce import Order, ShopError, Unclear, WooCommerce

log = logging.getLogger("northcx.shop")
SETTINGS, STATE, SECRET = "shop", "shop_state", "shop_key"
FIND, REFUND = "find_shop_order", "refund_shop_order"
TRIES_PER_HOUR = {"conversation": 10, "order": 20}
HOST_RE = re.compile(r"^(?=.{1,253}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$")
KEY_RE = re.compile(r"[\x21-\x39\x3b-\x7e]{1,200}")  # printable, no spaces, no ":"
NO_EMAIL = "Ask the customer for the email address they used for the order, then try again. They have not written one in this conversation."
NOT_FOUND = "No order has that number together with an email address the customer gave. Ask them to check both. Do not say which of the two is wrong."
MEANING = {
    "pending": "waiting for payment", "processing": "paid and being prepared", "on-hold": "on hold: the shop is waiting for something, often the payment",
    "completed": "the shop has finished with it; this does not say whether it was delivered", "cancelled": "cancelled", "refunded": "refunded in full",
    "failed": "the payment failed"}


class FindOrder(BaseModel):
    order_number: str = Field(max_length=40, pattern=r"^#?[A-Za-z0-9][A-Za-z0-9._/-]*$", description="The order number the customer gave")


class RefundOrder(FindOrder):
    amount: float = Field(gt=0, description="How much to send back, in the currency of the order")
    reason: str = Field(max_length=200, description="Why, in a few words, for the shop's records. No personal data.")


def _address(text: str) -> str:
    text = text.strip()
    try:
        parts = urlsplit(text if "://" in text else f"https://{text}")
        host, port = (parts.hostname or "").lower(), parts.port
    except ValueError:
        host, port, parts = "", None, urlsplit("")
    if parts.scheme != "https":
        raise ShopError(400, "The address must start with https://, so that the key and the orders travel encrypted.")
    if not HOST_RE.match(host) or parts.username or parts.password or parts.query or parts.fragment or not re.fullmatch(r"[A-Za-z0-9._~/-]*", parts.path) or ".." in parts.path:
        raise ShopError(400, "Enter the address of the shop, such as https://shop.example.com.")
    return f"https://{host}{f':{port}' if port and port != 443 else ''}{parts.path.rstrip('/')}"


class Shop:
    def __init__(self, settings: SettingsRepo, vault: Vault, private_hosts: set[str], policy: Policy | None = None, transport: Any = None,
                 resolver: Callable[[str, int], Awaitable[list[str]]] = system_resolver, limiter: Any = None):
        self.settings, self.vault, self.private_hosts, self.policy = settings, vault, private_hosts, policy
        self.transport, self.resolver, self.limiter = transport, resolver, limiter or RateLimiter()
        self.registry: Any = None  # set by the server, with the agents
        self._refunding = asyncio.Lock()  # one at a time, so two of them cannot both count the same money as still there

    # ---- what the admin does ----
    async def get(self) -> dict[str, Any] | None:
        return await self.settings.get(SETTINGS)

    async def problem(self) -> str | None:
        return (await self.settings.get(STATE) or {}).get("problem")

    def _ready(self) -> None:
        if current_tenant() != DEFAULT_TENANT:
            raise ShopError(501, "A shop cannot be connected when several organizations share the server. Ask whoever runs it.")
        if not self.vault.enabled:
            raise ShopError(501, "Keys cannot be stored yet. Add NORTHCX_MASTER_KEY to the server's settings and restart it.")

    async def _stored(self) -> dict[str, Any]:
        self._ready()
        cfg = await self.get()
        if cfg is None:
            raise ShopError(404, "No shop is connected.")
        return cfg

    async def _client(self, cfg: dict[str, Any], key: str | None = None) -> WooCommerce:
        if key is None:
            try:
                key = await self.vault.get(DEFAULT_TENANT, SECRET)
            except VaultError as e:
                raise ShopError(409, "The saved key cannot be opened, because NORTHCX_MASTER_KEY changed. Enter the key again.") from e
            if key is None:
                raise ShopError(409, "The key is missing. Enter it again.")
        await self._check_host(cfg["address"])
        return WooCommerce(cfg["address"], key, self.transport)

    async def _check_host(self, address: str) -> None:
        parts = urlsplit(address)
        host = parts.hostname or ""
        if host not in self.private_hosts:
            try:
                addresses = await self.resolver(host, parts.port or 443)
            except OSError:
                raise ShopError(400, f"There is no server called {host}. Check the spelling.") from None
            if not addresses or any(private_address(a) for a in addresses):
                raise ShopError(400, f"{host} is inside a private network. If that is right, whoever runs the server adds it to NORTHCX_PRIVATE_HOSTS.")
        if self.policy is not None and self.policy.strict and flow("Shop", "both", host, "", self.policy)["status"] != "ok":
            raise ShopError(400, f"The data location rules of this server do not allow {host}. Whoever runs the server can add it to the residency file.")

    async def save(self, address: str, key: str | None, secret: str | None, by: str) -> dict[str, Any]:
        """Tries the key first: a shop that does not answer is not saved."""
        self._ready()
        address, before = _address(address), await self.get()
        if bool(key) != bool(secret):
            raise ShopError(400, "Enter both parts of the key.")
        if not key and (before is None or before["address"] != address):
            raise ShopError(400, "Enter the key. It is asked for again when the address changes.")
        if key and not (KEY_RE.fullmatch(key) and KEY_RE.fullmatch(secret or "")):
            raise ShopError(400, "The key has a letter or sign that a WooCommerce key never has. Copy both parts again.")
        client = await self._client({"address": address}, f"{key}:{secret}" if key else None)
        found = await client.check()
        if key:
            await self.vault.put(DEFAULT_TENANT, SECRET, f"{key}:{secret}", by)
        same = before is not None and before["address"] == address and before["currency"] == found["currency"]
        cfg = {"kind": "woocommerce", "address": address, **found, "refundLimit": before["refundLimit"] if before and same else None,
               "enabled": True if before is None else before["enabled"], "savedBy": by, "savedAt": time.time()}
        await self.settings.put(STATE, {"problem": None}, by)
        await self.settings.put(SETTINGS, cfg, by)
        self._offer(True)
        return cfg

    async def switch(self, enabled: bool, by: str) -> dict[str, Any]:
        cfg = await self._stored()
        cfg["enabled"] = enabled
        await self.settings.put(SETTINGS, cfg, by)
        return cfg

    async def allow_refunds(self, limit: float | None, by: str) -> tuple[str | None, dict[str, Any]]:
        """Up to how much per order an agent may refund without a person. None: never. Returns what it was before, too."""
        cfg = await self._stored()
        before, amount = cfg["refundLimit"], None if limit is None else Decimal(str(limit))
        if amount is not None and (amount <= 0 or amount != round(amount, 2)):
            raise ShopError(400, "Enter an amount above zero, with at most two decimals.")
        cfg["refundLimit"] = None if amount is None else f"{amount:.2f}"
        await self.settings.put(SETTINGS, cfg, by)
        return before, cfg

    async def remove(self) -> None:
        await self._stored()
        for name in (SETTINGS, STATE):
            await self.settings.delete(name)
        await self.vault.delete(DEFAULT_TENANT, SECRET)
        self._offer(False)

    def _offer(self, connected: bool) -> None:
        """An editor offers the actions only when there is a shop. They stay known to the server, so an agent that has them keeps working."""
        if self.registry is not None:
            self.registry.hidden = self.registry.hidden - {FIND, REFUND} if connected else self.registry.hidden | {FIND, REFUND}

    async def keep_current(self, every: float = 30.0) -> None:
        """A shop connected or removed through another copy of the server is noticed here."""
        while True:
            try:
                self._offer(await self.get() is not None)
            except Exception as e:  # noqa: BLE001  (the database was unreachable: try again)
                log.warning("the shop's settings could not be read: %s", e)
            await asyncio.sleep(every)

    async def flows(self) -> list[dict[str, Any]]:
        cfg = await self.get()
        return [flow("Shop", "both", urlsplit(cfg["address"]).hostname or "", "order numbers customers give, and refunds", self.policy)] if cfg else []

    # ---- what agents do ----
    async def _enabled(self) -> dict[str, Any]:
        cfg = await self.get() if current_tenant() == DEFAULT_TENANT else None
        if cfg is None or not cfg["enabled"]:
            raise ShopError(409, "Orders cannot be looked up right now: the shop is not connected or is switched off. Say so and offer to pass the customer to a person.")
        return cfg

    async def _noted(self, work: Awaitable[Any]) -> Any:
        """Runs it, and keeps for the admin whether the shop could be used."""
        problem = None
        try:
            return await work
        except ShopError as e:
            problem = str(e)
            raise
        finally:
            if problem != await self.problem():
                await self.settings.put(STATE, {"problem": problem, "at": time.time()}, "server")

    async def _own(self, number: str, ctx: ToolContext) -> tuple[dict[str, Any], WooCommerce, Order]:
        """The order, if it is this customer's."""
        if not ctx.emails:
            raise ValueError(NO_EMAIL)
        number = number.lstrip("#")
        cfg = await self._enabled()
        client = await self._noted(self._client(cfg))
        order = await self._noted(client.order(number))
        if order is None or not ctx.emails.has(order.email):
            raise ValueError(NOT_FOUND)
        return cfg, client, order

    async def _count(self, number: str, ctx: ToolContext) -> None:
        """Order numbers are easy to guess, so tries are limited: per conversation, and per order across all conversations."""
        for kind, what in (("conversation", ctx.session_id), ("order", number.lstrip("#").casefold())):
            if await self.limiter.count(f"shop:{kind}:{what}", 3600) > TRIES_PER_HOUR[kind]:
                raise ValueError("Too many orders were looked up. Do not try again in this conversation; offer to pass the customer to a person.")

    async def find(self, data: FindOrder, ctx: ToolContext) -> dict[str, Any]:
        try:
            await self._count(data.order_number, ctx)
            _, _, o = await self._own(data.order_number, ctx)
        except ValueError as e:  # an answer for the agent, not a failure to try again
            return {"error": str(e)}
        return {"order": o.number, "status": o.status, "meaning": MEANING.get(o.status, "a status this shop made itself"), "placed": o.placed, "paid": o.paid,
                "total": str(o.total), "currency": o.currency, "refunded": str(o.refunded), "items": o.items}

    @staticmethod
    def _amount(cfg: dict[str, Any], o: Order, data: RefundOrder) -> Decimal:
        """The amount as the shop writes it. Raises ValueError for one that cannot be refunded, so nobody is asked to approve it."""
        amount = Decimal(str(data.amount))
        if not cfg["canRefund"]:
            raise ValueError("The shop's key may only read orders, so refunds are not possible here. Offer to pass the customer to a person.")
        if not o.paid or o.status in ("cancelled", "failed", "refunded"):
            raise ValueError("This order was not paid, or was already cancelled or refunded, so there is nothing to send back.")
        exact = o.exact(amount)
        if exact != amount:
            raise ValueError(f"{data.amount} is not an amount in {o.currency}: it has too many decimals.")
        if exact > o.left:
            raise ValueError(f"At most {o.left} {o.currency} can still be refunded on this order.")
        return exact

    @staticmethod
    def _needs_person(cfg: dict[str, Any], o: Order, amount: Decimal) -> str | None:
        limit = Decimal(cfg["refundLimit"]) if cfg["refundLimit"] else None
        if limit is not None and o.currency == cfg["currency"] and o.refunded + amount <= limit:
            return None
        so_far = f", {o.refunded} refunded so far" if o.refunded else ""
        return f"Refund of {amount} {o.currency} on order {o.number} (paid {o.total}{so_far})"

    async def review_refund(self, data: RefundOrder, ctx: ToolContext) -> str | None:
        await self._count(data.order_number, ctx)
        cfg, _, order = await self._own(data.order_number, ctx)
        return self._needs_person(cfg, order, self._amount(cfg, order, data))

    async def refund(self, data: RefundOrder, ctx: ToolContext) -> dict[str, Any]:
        """Everything is checked again: an approval may have waited for hours, and the order may have changed."""
        key = ctx.idempotency_key
        if not key:
            raise ValueError("A refund needs a key that says which one it is.")
        async with self._refunding:
            cfg, client, order = await self._own(data.order_number, ctx)
            if not await self._noted(client.made(order, key)):
                amount = self._amount(cfg, order, data)
                if not ctx.approved and (why := self._needs_person(cfg, order, amount)):
                    raise ValueError(f"{why} needs a person's approval.")
                await self._send(client, order, amount, data.reason, key)
        return {"order": order.number, "refunded": str(order.exact(Decimal(str(data.amount)))), "currency": order.currency, "note": "The money goes back the way the customer paid."}

    async def _send(self, client: WooCommerce, order: Order, amount: Decimal, reason: str, key: str) -> None:
        try:
            await client.refund(order, amount, reason, key)
        except Unclear as e:
            try:
                if await client.made(order, key):
                    return
            except ShopError:
                pass
            raise ShopError(502, f"The shop did not say whether it refunded {amount} {order.currency} on order {order.number}. Look at the order in the shop before "
                                 "anyone tries again.") from e

    def tools(self) -> list[Tool]:
        return [
            Tool(FIND, "Look up one of the customer's own orders in the shop: its status, items, total and refunds. The customer must have written the order number and "
                 "the email address of the order in this conversation; the server checks the address.", FindOrder, self.find, effect="read", untrusted_output=True, needs_emails=True),
            Tool(REFUND, "Send money back for one of the customer's own paid orders. The server checks that it is their order and how much is left. A person usually has to "
                 "approve it first.", RefundOrder, self.refund, requires_approval=lambda _: "A refund in the shop needs a person's approval", review=self.review_refund,
                 untrusted_output=True, needs_emails=True)]
