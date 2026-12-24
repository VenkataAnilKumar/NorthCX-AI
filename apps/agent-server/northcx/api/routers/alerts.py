"""Alerts: what is firing, what fired lately, when each one is raised and who gets an email."""
from __future__ import annotations

from typing import Any

from fastapi import FastAPI, Request

from northcx.alert_settings import CHANGEABLE
from northcx.alerts import AlertConfigError, rule_view
from northcx.api.alert_responses import AlertEmails, AlertEvent, AlertRuleState, AlertStatus
from northcx.api.common import _err
from northcx.api.deps import AppDeps
from northcx.api.setup_models import AlertEmailsBody, AlertRuleBody


# What the page shows when the settings file switches alerts off.
OFF = {"enabled": False, "lastRun": None, "webhook": False, "rulesFromFile": False, "emails": [], "emailProblem": None, "rules": [], "active": [], "recent": [], "undelivered": 0}


def register(app: FastAPI, d: AppDeps) -> None:
    alerts = d.alerts
    record = d.record

    def off() -> Any:
        return _err(501, "not_configured", "Alerts are switched off on this server. Remove NORTHCX_ALERTS=off from its settings and restart it.")

    @app.get("/v1/alerts", responses={200: {"model": AlertStatus}})
    async def alert_status() -> Any:
        """The alert rules, which are firing now, and recent alert events."""
        return await alerts.status() if alerts is not None else OFF

    @app.put("/v1/alerts/rules/{name}", responses={200: {"model": AlertRuleState}})
    async def change_rule(name: str, body: AlertRuleBody, request: Request) -> Any:
        """Switch a rule on or off, or change when it fires. It applies from the next look at the figures."""
        if alerts is None or alerts.settings is None:
            return off()
        if alerts.from_file:
            return _err(409, "conflict", "The alert rules are in a file on the server (NORTHCX_ALERT_RULES). Change them there.")
        rule = next((r for r in await alerts.rules() if r.name == name), None)
        if rule is None:
            return _err(404, "not_found", "There is no such alert")
        changes = dict(zip(CHANGEABLE, (body.on, body.threshold, body.windowMinutes, body.minSamples), strict=True))
        try:
            new = await alerts.settings.save_rule(rule, changes, d.actor(request, None))
        except AlertConfigError as e:
            return _err(400, "bad_request", str(e))
        alerts.look_again()
        await record(request, "alert.rule", name, **changes)
        return rule_view(new)

    @app.put("/v1/alerts/emails", responses={200: {"model": AlertEmails}})
    async def change_emails(body: AlertEmailsBody, request: Request) -> Any:
        """Who gets an email when an alert starts and when it is over. An empty list stops the emails."""
        if alerts is None or alerts.settings is None or alerts.mail is None:
            return off()
        try:
            saved = await alerts.settings.save_emails(body.emails, await alerts.mail.address(), d.actor(request, None))
        except AlertConfigError as e:
            return _err(400, "bad_request", str(e))
        await record(request, "alert.emails", "alerts", addresses=len(saved))
        return {"emails": saved}

    @app.post("/v1/alerts/test", responses={200: {"model": AlertEvent}})
    async def alert_test(request: Request) -> Any:
        """Sends a test alert through the real delivery path and reports whether it was accepted."""
        if alerts is None:
            return off()
        if not (await d.access.limiter.hit(f"alerts-test:{request.state.identity.key_id or 'open'}", 6))[0]:
            return d.too_many(60, "test alerts")
        e = await alerts.send_test()
        await record(request, "alert.test", "alerts", delivery=e["delivery"]["status"], email=e["email"]["status"])
        return {k: v for k, v in e.items() if k != "_id"}
