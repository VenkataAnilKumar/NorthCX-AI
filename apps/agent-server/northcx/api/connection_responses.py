"""Response bodies of the routes for connected systems. northcx/api/responses.py says what these models are for."""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from northcx.api.responses import Response
from northcx.api.shop_responses import ShopAction


class SystemToken(Response):
    savedAt: float
    savedBy: str


class SystemConnection(Response):
    id: str
    name: str
    url: str
    host: str
    trusted: bool = Field(description="Whether the system is believed when it says that an action only looks things up. If not, every action waits for a person.")
    secret: str | None = Field(description="The name of the credential, never its value.")
    token: SystemToken | None = Field(description="When the access token was entered in the app, and by whom. None when there is none, or it comes from the settings file.")
    enabled: bool
    problem: str | None = Field(description="Why the system or one of its actions could not be used the last time an agent tried.")
    actions: list[ShopAction] = Field(description="The allowed actions.")
    approvedTools: list[str]
    createdBy: str
    createdAt: float
    updatedBy: str
    updatedAt: float


class SystemConnectionList(Response):
    connections: list[SystemConnection]
    allowedHosts: list[str] = Field(description="Hosts the settings file names.")
    canStore: bool = Field(description="False until the server has a master key: access tokens cannot be stored without one.")


class OfferedAction(Response):
    name: str
    serverName: str
    description: str
    inputs: list[str]
    access: Literal["reads", "changes"]
    fingerprint: str = Field(description="Send it back when allowing the action, so that exactly what was seen is allowed.")
    approved: bool
    changed: bool = Field(description="It was allowed, and the system has changed it since.")


class SkippedAction(Response):
    name: str
    reason: str


class SystemReview(Response):
    tools: list[OfferedAction]
    skipped: list[SkippedAction] = Field(description="Actions that cannot be allowed, and why.")


class SystemCheck(Response):
    reachable: bool
    message: str | None
    added: list[str]
    changed: list[str]
    removed: list[str]
