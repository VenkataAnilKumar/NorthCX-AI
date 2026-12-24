"""Response bodies of the routes for alerts. northcx/api/responses.py says what these models are for."""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from northcx.api.responses import Response


class AlertRuleState(Response):
    name: str
    title: str
    metric: str
    above: bool = Field(description="False for a rule in the settings file that fires below its threshold.")
    threshold: float = Field(description="A share from 0 to 1, or seconds for p95_latency_seconds.")
    windowMinutes: int
    minSamples: int = Field(description="With fewer answers than this in the window, the rule stays quiet.")
    severity: Literal["warning", "critical"]
    cooldownMinutes: int
    on: bool


class FiringAlert(Response):
    rule: str
    title: str
    detail: str
    advice: str
    since: float
    last_fired: float
    value: float
    samples: int
    severity: Literal["warning", "critical"]


class AlertDelivery(Response):
    status: Literal["sent", "retrying", "failed", "not_configured"]
    attempts: int
    at: float | None = None
    error: str | None = Field(None, description="What went wrong, without an address.")


class AlertEvent(Response):
    event: Literal["alert.fired", "alert.cleared", "alert.test"]
    rule: str
    title: str
    detail: str
    metric: str
    severity: str
    value: float | None
    threshold: float | None
    samples: int
    windowMinutes: int
    at: float
    delivery: AlertDelivery | None = Field(None, description="The webhook in the settings file.")
    email: AlertDelivery | None = Field(None, description="None when nobody was emailed about it.")


class AlertStatus(Response):
    enabled: bool = Field(description="False when the settings file switches alerts off; the lists are then empty.")
    lastRun: float | None = Field(description="When this server process last looked. None in a process that runs no background jobs.")
    webhook: bool
    rulesFromFile: bool = Field(description="The rules come from NORTHCX_ALERT_RULES and cannot be changed here.")
    emails: list[str]
    emailProblem: str | None = Field(description="Why no email can be sent now.")
    rules: list[AlertRuleState]
    active: list[FiringAlert]
    recent: list[AlertEvent]
    undelivered: int = Field(description="How many recent alerts could not be sent.")


class AlertEmails(Response):
    emails: list[str]
