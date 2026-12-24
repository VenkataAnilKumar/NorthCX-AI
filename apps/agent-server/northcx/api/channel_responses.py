"""Response bodies of the routes for the customer channels. northcx/api/responses.py says what these models are for."""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from northcx.api.responses import Response


class Channel(Response):
    id: Literal["web", "email", "sms", "whatsapp", "telegram", "voice"]
    label: str
    configured: bool
    enabled: bool
    source: Literal["app", "settings"] = Field(description="Where it is set up: in the app, or in the server's settings file, which the app cannot change.")
    agents: list[str]
    address: str | None
    inbound: str
    lastReceivedAt: float | None
    problem: str | None


class ChannelList(Response):
    channels: list[Channel]


class EmailSettings(Response):
    address: str
    fromName: str
    agent: str
    username: str
    imapHost: str
    imapPort: int
    smtpHost: str
    smtpPort: int
    enabled: bool
    savedBy: str
    savedAt: float


class EmailChannelSettings(Response):
    canStore: bool = Field(description="False until the server has a master key: passwords cannot be stored without one.")
    settings: EmailSettings | None
    checkedAt: float | None = Field(description="When the mailbox was last looked at.")
    problem: str | None
    waiting: int = Field(description="Messages that could not be answered yet and are tried again.")
    skipped: int = Field(description="Messages that were not answered: too large, unreadable, or tried for a day.")


class EmailTestSent(Response):
    sent: bool


class PhoneSettings(Response):
    account: str = Field(description="The Twilio Account SID, or the ID Meta gives the WhatsApp number.")
    number: str
    agent: str
    publicAddress: str
    webhook: str = Field(description="Where the service has to send messages: the admin enters it there.")
    verifyToken: str | None = Field(description="WhatsApp only: the admin enters it at Meta together with the address.")
    enabled: bool
    savedBy: str
    savedAt: float


class PhoneChannelSettings(Response):
    canStore: bool = Field(description="False until the server has a master key: secrets cannot be stored without one.")
    settings: PhoneSettings | None
    problem: str | None = Field(description="Why the last reply could not be sent.")
