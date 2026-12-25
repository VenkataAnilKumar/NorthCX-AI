"""Response bodies of the routes for replies a person sends. northcx/api/responses.py says what these models are for."""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from northcx.api.responses import Rate, Response


class Draft(Response):
    """A reply an agent wrote, and what a person did with it."""
    id: str
    sessionId: str
    agentId: str
    agentVersion: int | None
    customerId: str | None
    traceId: str
    customerMessage: str
    draft: str
    state: Literal["pending", "sent", "edited", "rejected", "expired"]
    finalText: str | None = Field(description="What the customer got. Null when nothing was sent.")
    reasons: list[str]
    note: str | None
    decidedBy: str | None
    decidedAt: float | None
    createdAt: float


class DraftList(Response):
    drafts: list[Draft]


class DraftSummary(Response):
    days: float
    total: int
    pending: int
    sent: int
    edited: int
    rejected: int
    expired: int
    decided: int
    agreement: Rate = Field(description="Drafts sent unchanged, out of those decided.")
    rejectReasons: dict[str, int]
    note: str
