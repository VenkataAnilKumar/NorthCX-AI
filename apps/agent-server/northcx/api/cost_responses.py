"""Response bodies of the routes for AI costs and limits. northcx/api/responses.py says what these models are for."""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from northcx.api.responses import Response


class Used(Response):
    tokens: int
    cost: float = Field(description="In `currency`. A model without a price in it counts as zero.")


class UsedOnDay(Used):
    day: str = Field(description="A UTC day, as YYYY-MM-DD.")
    agent: str | None = Field(description="None when the model was used for something other than an agent's conversation; `use` then says what.")
    use: str | None


class UsedByAgent(Used):
    agent: str


class UsedFor(Used):
    name: str


class DailyLimits(Response):
    dailyTokenLimit: int | None
    dailyMoneyLimit: float | None
    setInApp: bool = Field(description="False when they come from the server's settings file, or when there are none.")


class Usage(Response):
    days: int
    currency: str
    rows: list[UsedOnDay]
    byAgent: list[UsedByAgent]
    byUse: list[UsedFor] = Field(description="Everything that was not an agent's conversation, such as drafting, reply suggestions and live simulations.")
    byModel: list[UsedFor]
    byTeam: list[UsedFor] = Field(description="Staff use, by team.")
    totals: Used
    today: Used = Field(description="Since midnight UTC, which is what the daily limits count.")
    limits: DailyLimits


class PricePerMillion(Response):
    inputPerMillion: float
    outputPerMillion: float
    currency: str


class ModelPrice(Response):
    model: str = Field(description="As provider:model.")
    inUse: bool = Field(description="Whether this server is set up to call it. False for one that was only used in the last 30 days.")
    price: PricePerMillion | None
    source: Literal["app", "file"] | None = Field(description="Entered in the app, or in the server's providers file.")
    counts: bool = Field(description="Whether its price is in the currency of the limits. Without that its use counts as zero.")


class ModelPriceList(Response):
    currency: str
    models: list[ModelPrice]


class LimitsSaved(Response):
    saved: bool
    setHere: dict[str, float | int | str]


class LimitsCleared(Response):
    cleared: bool
