"""What NorthCX says to a WooCommerce shop: find an order by its number, and refund it. Uses the shop's own REST API (wc/v3) with a key the shop owner makes.

Every message in a ShopError can be shown to an admin or read by an agent; none holds the key."""
from __future__ import annotations

import ssl
from dataclasses import dataclass
from decimal import Decimal
from typing import Any
from urllib.parse import urlsplit

import httpx

TIMEOUT = 20.0
REFUND_TIMEOUT = 60.0  # the shop waits for its payment company
MAX_BYTES = 2 * 1024 * 1024
REFUND_KEY = "northcx_key"  # written on each refund, so the same one is never made twice
_FIELDS = "id,number,status,currency,total,date_created,date_paid,billing,line_items,refunds"
_GONE = {"trash", "auto-draft", "checkout-draft"}


class ShopError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


class Unclear(ShopError):
    """The shop did not answer clearly, so what was asked may or may not have happened."""


@dataclass
class Order:
    id: int
    number: str
    email: str
    status: str
    currency: str
    total: Decimal
    refunded: Decimal
    paid: bool
    placed: str
    items: list[dict[str, Any]]

    @property
    def left(self) -> Decimal:
        return self.total - self.refunded

    def exact(self, amount: Decimal) -> Decimal:
        """The amount with as many decimals as the shop uses for this order's currency."""
        return amount.quantize(self.total)


def _order(data: dict[str, Any]) -> Order | None:
    if data["status"] in _GONE:
        return None
    return Order(int(data["id"]), str(data["number"]), str(data["billing"].get("email") or ""), str(data["status"]), str(data["currency"]), Decimal(data["total"]),
                 sum((abs(Decimal(r["total"])) for r in data["refunds"]), Decimal(0)), data["date_paid"] is not None, str(data["date_created"])[:10],
                 [{"name": str(i["name"]), "quantity": i["quantity"], "total": str(i["total"])} for i in data["line_items"]])


class WooCommerce:
    def __init__(self, address: str, key: str, transport: httpx.AsyncBaseTransport | None = None):
        self.address, self.transport = address, transport
        name, _, secret = key.partition(":")
        self._auth = httpx.BasicAuth(name, secret)
        self.host = urlsplit(address).hostname or ""

    async def _ask(self, method: str, path: str, *, params: dict[str, Any] | None = None, body: dict[str, Any] | None = None, timeout: float = TIMEOUT) -> tuple[int, Any]:
        """The status and the JSON the shop answered with. Redirects are not followed, so the key goes to no other address."""
        try:
            async with httpx.AsyncClient(timeout=timeout, follow_redirects=False, auth=self._auth, transport=self.transport) as client:
                async with client.stream(method, f"{self.address}/wp-json/wc/v3{path}", params=params, json=body) as r:
                    content = b""
                    async for part in r.aiter_bytes():
                        content += part
                        if len(content) > MAX_BYTES:
                            raise Unclear(502, f"{self.host} sent more than NorthCX reads.")
        except httpx.HTTPError as e:
            if isinstance(e.__cause__, ssl.SSLError) or "CERTIFICATE" in str(e).upper():
                raise ShopError(400, f"The certificate of {self.host} is for another name, has ended or is not trusted.") from e
            raise Unclear(502, f"{self.host} did not answer. Check the address, or try again later.") from e
        if 300 <= r.status_code < 400:
            raise ShopError(400, f"{self.host} sends visitors on to {_origin(r.headers.get('location', ''))}. Enter the address the shop itself uses.")
        try:
            return r.status_code, httpx.Response(200, content=content).json()
        except ValueError:
            if r.status_code >= 500:
                raise Unclear(502, f"{self.host} answered with error {r.status_code}. Try again later.") from None
            raise ShopError(400, f"There is no WooCommerce shop at {self.address}. Check the address. In WordPress, Settings, Permalinks must not be set to Plain.") from None

    def _refused(self, status: int, data: Any) -> ShopError:
        code, message = (str(data.get("code", "")), str(data.get("message", ""))[:200]) if isinstance(data, dict) else ("", "")
        if status in (401, 403):
            return ShopError(400, f"{self.host} refused the key. Check both parts, and that the key belongs to someone who may manage orders.")
        if code == "rest_no_route":
            return ShopError(400, f"{self.host} is a WordPress site without WooCommerce, or WooCommerce is switched off.")
        return ShopError(502, f"{self.host} answered: {message or f'error {status}'}")

    async def _get(self, path: str, **params: Any) -> Any:
        status, data = await self._ask("GET", path, params=params)
        if status != 200:
            raise self._refused(status, data)
        return data

    async def check(self) -> dict[str, Any]:
        """Whether the key works, the shop's currency, and whether the key may also make refunds. Changes nothing in the shop."""
        await self._get("/orders", per_page=1, _fields="id")
        currency = (await self._get("/data/currencies/current", _fields="code"))["code"]
        _, data = await self._ask("POST", "/orders/0/refunds", body={})  # order 0 never exists: a key that may write is told so, one that may only read is refused
        return {"currency": currency, "canRefund": isinstance(data, dict) and data.get("code") == "woocommerce_rest_invalid_order_id"}

    async def order(self, number: str) -> Order | None:
        """The order with this number. A shop may show other numbers than its own ids, so the number is always compared."""
        if number.isascii() and number.isdigit() and len(number) < 19:
            status, data = await self._ask("GET", f"/orders/{int(number)}", params={"_fields": _FIELDS})
            if status == 200 and str(data["number"]) == number:
                return _order(data)
            if status not in (200, 404):
                raise self._refused(status, data)
        for data in await self._get("/orders", search=number, per_page=20, _fields=_FIELDS):
            if str(data["number"]).casefold() == number.casefold():
                return _order(data)
        return None

    async def made(self, order: Order, key: str) -> bool:
        """Whether the refund with this key is already in the shop."""
        return any(m.get("key") == REFUND_KEY and m.get("value") == key for r in await self._get(f"/orders/{order.id}/refunds", per_page=100) for m in r["meta_data"])

    async def refund(self, order: Order, amount: Decimal, reason: str, key: str) -> None:
        """Send money back the way the customer paid. Raises Unclear when it may or may not have happened."""
        status, data = await self._ask("POST", f"/orders/{order.id}/refunds", timeout=REFUND_TIMEOUT,
                                       body={"amount": str(amount), "reason": reason, "api_refund": True, "meta_data": [{"key": REFUND_KEY, "value": key}]})
        if status == 201:
            return
        if status >= 500 and not (isinstance(data, dict) and str(data.get("code", "")).startswith("woocommerce_")):
            raise Unclear(502, f"{self.host} answered with error {status}.")
        raise self._refused(status, data)


def _origin(url: str) -> str:
    try:
        parts = urlsplit(url)
        return f"{parts.scheme}://{parts.netloc.rpartition('@')[2]}" if parts.netloc else "another page"
    except ValueError:
        return "another page"
