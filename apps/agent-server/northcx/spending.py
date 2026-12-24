"""Counting what every model call used and cost, and who it was for.

A conversation turn is counted against its agent. Every other call the server makes to a model (safety checks, summaries, reply suggestions, drafting,
live simulations) goes through `CountedLLM`, so the daily limits cover all of them and the Costs page can say what they were for."""
from __future__ import annotations

from contextvars import ContextVar
from dataclasses import dataclass
from typing import Any

from .types import LLMRequest, LLMResponse

# The agent (and the person's team, for staff) whose turn is running: what a safety check or a summary inside that turn is counted against.
SPENDER: ContextVar[tuple[str, str | None] | None] = ContextVar("northcx_spender", default=None)
OTHER_USE = "use:"  # how a use that is no agent's is named in the count; an agent id cannot contain ':'


class LimitReached(RuntimeError):
    """The daily token or spending limit is used up, so this call was not made."""

    def __init__(self) -> None:
        super().__init__("The daily AI limit is used up. It starts again at midnight UTC, or an admin can raise it under AI costs")


@dataclass
class Charge:
    tokens: int
    cost: float
    currency: str
    unpriced: bool  # a spending limit is in force and this model has no price in its currency, so the call counted as zero


async def charge(runtime: Any, res: LLMResponse, spender: str, team: str | None = None) -> Charge:
    """Count one answer. The model is named as it was asked for, which is the name an admin sets a price for; a provider may answer under a longer one."""
    _, money_limit, currency = await runtime.ledger.limits()
    tokens, cost, price = sum(int(v) for v in res.usage.values()), 0.0, None
    model = res.asked or res.model
    name = f"{res.provider}:{model}" if res.provider and model else model
    if res.usage and name:
        price = await runtime.model_prices.find(name)
        if price is None and runtime.pricing is not None:
            price = runtime.pricing(res.provider, model) or runtime.pricing(res.provider, res.model)
    priced = price is not None and price.currency == currency
    if priced:
        cost = price.cost(int(res.usage.get("input_tokens", 0)), int(res.usage.get("output_tokens", 0)))
    await runtime.ledger.charge(spender, tokens, cost, model=name, team=team)
    return Charge(tokens, cost, currency, bool(res.usage) and money_limit is not None and not priced)


class CountedLLM:
    """The runtime's model for everything that is not an agent's own answer.

    `by_agent`: count a call made during a conversation turn against that turn's agent. `stops`: refuse the call when a daily limit is used up. Safety
    checks do not stop: the answer they check is already paid for, and the turn after it is the one that is not made."""

    def __init__(self, runtime: Any, use: str, by_agent: bool = False, stops: bool = True):
        self.runtime, self.use, self.by_agent, self.stops = runtime, use, by_agent, stops

    async def complete(self, req: LLMRequest) -> LLMResponse:
        if self.stops and await self.runtime.ledger.over_budget():
            raise LimitReached()
        res = await self.runtime.llm.complete(req)
        spender, team = (SPENDER.get() if self.by_agent else None) or (OTHER_USE + self.use, None)
        await charge(self.runtime, res, spender, team)
        return res
