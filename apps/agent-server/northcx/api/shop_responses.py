"""Response bodies of the routes for the shop. northcx/api/responses.py says what these models are for."""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from northcx.api.responses import Response


class ShopSettings(Response):
    kind: Literal["woocommerce"]
    address: str
    currency: str
    canRefund: bool = Field(description="False when the key may only read: orders can be looked up, refunds cannot be made.")
    refundLimit: str | None = Field(description="Up to how much per order an agent refunds without a person, in the shop's currency. None: every refund waits for a person.")
    enabled: bool
    savedBy: str
    savedAt: float


class ShopAction(Response):
    name: str
    description: str
    effect: Literal["read", "write"]
    agents: list[str] = Field(description="The live agents that have it.")


class ShopConnection(Response):
    canStore: bool = Field(description="False until the server has a master key: keys cannot be stored without one.")
    settings: ShopSettings | None
    problem: str | None = Field(description="Why the shop could not be used the last time an agent tried.")
    actions: list[ShopAction]
