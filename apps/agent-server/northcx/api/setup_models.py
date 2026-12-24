"""Request bodies for what an admin sets up: channels, the shop, other systems, alerts and what AI models cost."""
from __future__ import annotations

from typing import Annotated

from pydantic import BaseModel, Field


class EmailChannelBody(BaseModel):
    address: str = Field(max_length=254)
    fromName: str = Field(default="", max_length=80)
    agent: str = Field(min_length=1, max_length=80)
    username: str = Field(min_length=1, max_length=254)
    password: str | None = Field(default=None, max_length=500, description="Leave out to keep the stored one.")
    imapHost: str = Field(max_length=253)
    imapPort: int = Field(default=993, ge=1, le=65535)
    smtpHost: str = Field(max_length=253)
    smtpPort: int = Field(default=587, ge=1, le=65535)


class EmailTestBody(BaseModel):
    to: str = Field(max_length=254)


class SmsChannelBody(BaseModel):
    account: str = Field(min_length=1, max_length=60, description="The Twilio Account SID.")
    number: str = Field(min_length=1, max_length=40)
    token: str | None = Field(default=None, max_length=200, description="The auth token. Leave out to keep the stored one.")
    agent: str = Field(min_length=1, max_length=80)
    publicAddress: str = Field(min_length=1, max_length=300)


class WhatsAppChannelBody(BaseModel):
    account: str = Field(min_length=1, max_length=60, description="The phone number ID Meta gives the number.")
    token: str | None = Field(default=None, max_length=2000, description="The access token. Leave out to keep the stored one.")
    appSecret: str | None = Field(default=None, max_length=200, description="Leave out to keep the stored one.")
    agent: str = Field(min_length=1, max_length=80)
    publicAddress: str = Field(min_length=1, max_length=300)


class ShopBody(BaseModel):
    address: str = Field(min_length=1, max_length=300)
    key: str | None = Field(default=None, max_length=200, description="The consumer key. Leave both parts out to keep the stored ones.")
    secret: str | None = Field(default=None, max_length=200, description="The consumer secret.")


class RefundLimitBody(BaseModel):
    amount: float | None = Field(description="In the shop's currency, per order. Null: every refund waits for a person.")


class ConnectionBody(BaseModel):
    name: str = Field(max_length=24)
    url: str = Field(max_length=500)
    secret: str | None = Field(default=None, max_length=40)  # the name of a credential in the settings file
    token: str | None = Field(default=None, min_length=1, max_length=4000)  # or the access token itself, which is stored encrypted
    trusted: bool = False


class ConnectionUpdateBody(BaseModel):
    trusted: bool | None = None
    enabled: bool | None = None
    secret: str | None = Field(default=None, max_length=40)  # a new credential name; send `clearSecret` to remove it
    clear_secret: bool = Field(default=False, alias="clearSecret")
    token: str | None = Field(default=None, min_length=1, max_length=4000)  # a new access token, which is stored encrypted
    model_config = {"populate_by_name": True}


class AlertRuleBody(BaseModel):
    on: bool
    threshold: float = Field(gt=0, le=3600, allow_inf_nan=False)
    windowMinutes: int = Field(ge=1, le=1440)
    minSamples: int = Field(ge=1, le=100_000)


class AlertEmailsBody(BaseModel):
    emails: list[Annotated[str, Field(max_length=254)]] = Field(max_length=20)


class ModelPriceBody(BaseModel):
    model: str = Field(min_length=1, max_length=200)  # as provider:model
    inputPerMillion: float
    outputPerMillion: float
