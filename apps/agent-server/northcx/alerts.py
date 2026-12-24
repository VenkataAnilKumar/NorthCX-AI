"""Alerts (O9): watch recent behaviour and the daily AI limit, and raise a monitoring finding, an email and a signed webhook when something goes wrong.

Rules compare a metric over a recent window with a threshold, ignore windows with too few conversations to mean anything, and stay
quiet for a cooldown after firing. An alert clears itself when the metric recovers. Only production traffic is watched.
"""
from __future__ import annotations

import asyncio
import json
import logging
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import TYPE_CHECKING, Any, Awaitable, Callable

import httpx
import yaml

from . import alert_words
from .monitor import Finding
from .notify import sign
from .tenancy import current_tenant

if TYPE_CHECKING:
    from .alert_settings import AlertMail, AlertSettings

log = logging.getLogger("northcx.alerts")
LIMIT = "daily_limit_used"  # the share of today's AI limit that is used; measured from the usage ledger, not from conversations
METRICS = {
    "error_rate": lambda o: (o["errorRate"]["value"], o["errorRate"]["denominator"]),
    "escalation_rate": lambda o: (o["escalationRate"]["value"], o["escalationRate"]["denominator"]),
    "guardrail_block_rate": lambda o: (o["guardrailBlockRate"]["value"], o["guardrailBlockRate"]["denominator"]),
    "tool_error_rate": lambda o: (o["toolErrorRate"]["value"], o["toolErrorRate"]["denominator"]),
    "fallback_model_rate": lambda o: (o["fallbackModelRate"]["value"], o["fallbackModelRate"]["denominator"]),
    "p95_latency_seconds": lambda o: (o["latencySeconds"]["p95"], o["latencySeconds"]["samples"]),
}


class AlertConfigError(ValueError):
    pass


@dataclass
class AlertRule:
    name: str
    metric: str
    threshold: float
    window_minutes: int = 15
    min_samples: int = 20
    severity: str = "warning"
    cooldown_minutes: int = 60
    above: bool = True  # fire when the metric is above the threshold (False: below)
    on: bool = True

    def __post_init__(self) -> None:
        if self.metric not in METRICS and self.metric != LIMIT:
            raise AlertConfigError(f"rule '{self.name}': metric must be one of {', '.join(sorted([*METRICS, LIMIT]))}")
        if self.severity not in ("warning", "critical") or not 1 <= self.window_minutes <= 1440 or self.min_samples < 1 or self.cooldown_minutes < 0:
            raise AlertConfigError(f"rule '{self.name}': severity warning or critical, window 1-1440 minutes, min_samples >= 1, cooldown >= 0")
        if not self.threshold > 0:
            raise AlertConfigError(f"rule '{self.name}': the threshold must be above 0")

    def breached(self, value: float | None, samples: int, firing: bool) -> bool:
        if value is None or samples < self.min_samples:
            return False
        if self.metric == LIMIT:  # the alert for a limit that is used up replaces the one for a limit that is nearly used, unless that was sent before
            return value >= self.threshold and (self.threshold == 1 or value < 1 or firing)
        return value > self.threshold if self.above else value < self.threshold


DEFAULT_RULES = [
    AlertRule("error-rate-high", "error_rate", 0.10, severity="critical"),
    AlertRule("escalation-spike", "escalation_rate", 0.50),
    AlertRule("guardrail-blocks-spike", "guardrail_block_rate", 0.30),
    AlertRule("tool-failures-high", "tool_error_rate", 0.20),
    AlertRule("fallback-model-in-use", "fallback_model_rate", 0.20),
    AlertRule("slow-replies", "p95_latency_seconds", 30.0),
    AlertRule("daily-limit-near", LIMIT, 0.8, 1440, 1, cooldown_minutes=1440),
    AlertRule("daily-limit-reached", LIMIT, 1.0, 1440, 1, "critical", cooldown_minutes=1440),
]


def load_rules(path: str | Path) -> list[AlertRule]:
    try:
        data = yaml.safe_load(Path(path).read_text()) or {}
    except (OSError, yaml.YAMLError) as e:
        raise AlertConfigError(f"cannot read alert rules {path}: {e}") from e
    items = data.get("rules") if isinstance(data, dict) else None
    if not isinstance(items, list):
        raise AlertConfigError("the alert rules file needs a 'rules' list")
    rules, problems = [], []
    for i, r in enumerate(items, 1):
        try:
            if not isinstance(r, dict) or set(r) - {"name", "metric", "threshold", "window_minutes", "min_samples", "severity", "cooldown_minutes", "above"}:
                raise AlertConfigError(f"rule {i}: unknown settings")
            rules.append(AlertRule(**r))
        except (TypeError, AlertConfigError) as e:
            problems.append(str(e))
    if problems:
        raise AlertConfigError("; ".join(problems))
    if len({r.name for r in rules}) != len(rules):
        raise AlertConfigError("rule names must be unique")
    return rules


@dataclass
class ActiveAlert:
    rule: str
    since: float
    last_fired: float
    value: float
    samples: int
    severity: str


class WebhookAlerts:
    """Signed POST of each alert event (same scheme as the other webhooks). Failures are logged, not retried: the finding is the record."""

    def __init__(self, url: str, secret: str, client: httpx.AsyncClient | None = None):
        if not url.startswith(("https://", "http://")) or not secret:
            raise ValueError("NORTHCX_ALERT_WEBHOOK_URL must be an http(s) URL and needs NORTHCX_ALERT_WEBHOOK_SECRET")
        self.url, self.secret = url, secret
        self._client = client or httpx.AsyncClient(timeout=8.0, follow_redirects=False)

    async def send(self, event: dict[str, Any]) -> None:
        body = json.dumps(event, sort_keys=True).encode()
        ts = str(int(time.time()))
        r = await self._client.post(self.url, content=body, headers={"content-type": "application/json", "x-northcx-timestamp": ts,
                                                                        "x-northcx-signature": sign(self.secret, ts, body), "x-northcx-event": event["event"]})
        if r.status_code >= 300:
            raise RuntimeError(f"alert webhook returned {r.status_code}")


RETRY_WAITS = (1.0, 5.0)  # seconds before the second and third attempt to deliver an alert
MAIL_GAP = 3600.0  # an alert that comes and goes is emailed at most this often
OURS = ("delivery", "email", "_id")  # bookkeeping on an event that receivers are not sent


def safe_error(e: Exception) -> str:
    """What went wrong with a delivery, without an address or anything the receiver said."""
    from .channels.mailbox import MailboxError
    said = isinstance(e, MailboxError) or (isinstance(e, RuntimeError) and str(e).startswith("alert webhook returned "))
    return str(e) if said else type(e).__name__


@dataclass
class Book:
    """The alerts that are firing now, and recent events, oldest first."""
    active: dict[str, ActiveAlert] = field(default_factory=dict)
    events: list[dict[str, Any]] = field(default_factory=list)


class AlertManager:
    def __init__(self, insights: Any, monitor_repo: Any, rules: list[AlertRule] | None = None, notifier: WebhookAlerts | None = None,
                 clock: Callable[[], float] = time.time, sleep: Callable[[float], Any] = asyncio.sleep, state: Any = None,
                 settings: AlertSettings | None = None, mail: AlertMail | None = None, ledger: Any = None):
        self.state = state  # shared storage for firing alerts and events (several server processes); None keeps them in this process
        self.insights, self.monitor, self.notifier, self.clock = insights, monitor_repo, notifier, clock
        self.from_file = bool(rules)  # the settings file decides the rules
        self.base = rules or list(DEFAULT_RULES)
        self.settings, self.mail, self.ledger = settings, mail, ledger
        self.sleep = sleep
        self.feed: Any = None  # status events (events.py), when configured
        self.last_run: float | None = None
        self.local = Book()  # used when there is no shared storage
        self._looked: dict[tuple[str, int], float] = {}
        self._writing = asyncio.Lock()
        self._tasks: set[Any] = set()

    async def rules(self) -> list[AlertRule]:
        return self.base if self.from_file or self.settings is None else await self.settings.rules(self.base)

    async def book(self) -> Book:
        """From shared storage, so any server process continues where another left off."""
        if self.state is None:
            return self.local
        active, events = await self.state.load()
        return Book({k: ActiveAlert(**v) for k, v in active.items()}, events)

    # ---- telling people ----
    async def _deliver(self, e: dict[str, Any], key: str, send: Callable[[], Awaitable[None]]) -> None:
        """Send one event one way, trying up to three times, and record what happened on the event itself so it can be shown."""
        waits = (0.0, *RETRY_WAITS)
        for n, wait in enumerate(waits, 1):
            if wait:
                await self.sleep(wait)
            try:
                await send()
                e[key] = {**e[key], "status": "sent", "attempts": n, "at": self.clock()}
                e[key].pop("error", None)
                await self._persist(e)
                return
            except Exception as ex:
                e[key] = {**e[key], "status": "retrying" if n < len(waits) else "failed", "attempts": n, "error": safe_error(ex), "at": self.clock()}
                await self._persist(e)
        log.error("alert %s failed after %d attempts: %s", key, len(waits), e[key]["error"])

    async def _persist(self, e: dict[str, Any]) -> None:
        if self.state is not None and e.get("_id"):
            async with self._writing:  # the email and the webhook of one event finish in any order
                try:
                    await self.state.update_event(e["_id"], {k: v for k, v in e.items() if k != "_id"})
                except Exception:
                    log.exception("could not store the delivery status of an alert")

    async def _webhook(self, e: dict[str, Any]) -> None:
        await self.notifier.send({k: v for k, v in e.items() if k not in OURS})  # type: ignore[union-attr]

    async def _mail(self, e: dict[str, Any], to: list[str]) -> None:
        """One message each. Who got theirs is taken off the list, so a second attempt does not reach them twice."""
        problem: Exception | None = None
        for address in list(to):
            try:
                await self.mail.send(e, address)  # type: ignore[union-attr]
                to.remove(address)
            except Exception as ex:
                problem = ex
        if problem is not None:
            raise problem

    def _mail_due(self, e: dict[str, Any], events: list[dict[str, Any]], since: float | None) -> bool:
        """Whether people should get an email: once when something starts, and once when it is over if they heard that it started."""
        now = self.clock()

        def told(x: dict[str, Any]) -> bool:
            m = x.get("email") or {}
            return m.get("status") == "sent" or (m.get("status") == "retrying" and now - x["at"] < 120)

        earlier = [x["at"] for x in events if x is not e and x["rule"] == e["rule"] and x["event"] == "alert.fired" and told(x)]
        this_time = since is not None and any(at >= since for at in earlier)
        if e["event"] == "alert.cleared":
            return this_time
        return not this_time and not any(e["at"] - at < MAIL_GAP for at in earlier)

    async def settle(self) -> None:
        """Waits for deliveries in progress (for tests and shutdown)."""
        await asyncio.gather(*list(self._tasks), return_exceptions=True)

    async def send_test(self) -> dict[str, Any]:
        """A made-up event through the real delivery path, so an admin can check that alerts arrive before it matters."""
        e = {"event": "alert.test", "rule": "test", "title": alert_words.title("test", None), "metric": "test", "severity": "info", "value": None, "threshold": None,
             "samples": 0, "windowMinutes": 0, "at": self.clock(), "detail": "A test alert from NorthCX. Nothing is wrong."}
        to = await self.mail.recipients() if self.mail is not None else []
        for key, ready, send in (("delivery", self.notifier is not None, lambda: self._webhook(e)), ("email", bool(to), lambda: self._mail(e, to))):
            if not ready:
                e[key] = {"status": "not_configured", "attempts": 0}
                continue
            try:
                await send()
                e[key] = {"status": "sent", "attempts": 1, "at": self.clock()}
            except Exception as ex:
                e[key] = {"status": "failed", "attempts": 1, "error": safe_error(ex), "at": self.clock()}
        await self._remember(e, await self.book())
        return e

    async def raise_routine_alert(self, routine_id: str, severity: str, detail: str) -> None:
        """An alert a routine raises. The text is written by staff, never taken from a model or a customer."""
        e = {"event": "alert.fired", "rule": f"routine:{routine_id}", "title": alert_words.title("routine", None), "metric": "routine", "severity": severity,
             "value": None, "threshold": None, "samples": 0, "windowMinutes": 0, "at": self.clock(), "detail": detail}
        await self._publish(e, await self.book(), None)

    async def _remember(self, e: dict[str, Any], book: Book) -> None:
        book.events.append(e)
        del book.events[:-200]
        if self.state is not None:
            try:
                e["_id"] = await self.state.add_event({k: v for k, v in e.items() if k != "_id"})
            except Exception:
                log.exception("could not store an alert event")

    async def _publish(self, e: dict[str, Any], book: Book, since: float | None) -> None:
        """`since` is when the alert started firing."""
        event, rule, detail = e["event"], e["rule"], e["detail"]
        ways: list[tuple[str, Callable[[], Awaitable[None]]]] = []
        e["delivery"] = {"status": "not_configured", "attempts": 0}
        if self.notifier is not None:
            e["delivery"] = {"status": "retrying", "attempts": 0}
            ways.append(("delivery", lambda: self._webhook(e)))
        to = await self.mail.recipients() if self.mail is not None and self._mail_due(e, book.events, since) else []
        if to:
            e["email"] = {"status": "retrying", "attempts": 0}
            ways.append(("email", lambda: self._mail(e, to)))
        await self._remember(e, book)
        try:
            await self.monitor.add([Finding(f"alert:{rule}" if event == "alert.fired" else f"alert_cleared:{rule}",
                                            e["severity"] if event == "alert.fired" else "info", detail, "-", "-", "-")])
        except Exception:
            log.exception("could not record alert finding")
        if event == "alert.fired" and self.feed is not None:
            await self.feed.emit("alert.fired", {"rule": rule, "metric": e["metric"], "severity": e["severity"], "value": e["value"], "threshold": e["threshold"]})
        for key, send in ways:
            task = asyncio.ensure_future(self._deliver(e, key, send))  # in the background, so evaluating the next rule is not held up by a slow receiver
            self._tasks.add(task)
            task.add_done_callback(self._tasks.discard)

    # ---- watching ----
    async def _limit_used(self) -> float | None:
        """The share of today's AI limit that is used: of the money or of the tokens, whichever is further. None without a limit."""
        if self.ledger is None:
            return None
        tokens, money, _ = await self.ledger.limits()
        shares = ([await self.ledger.spent() / tokens] if tokens else []) + ([await self.ledger.money_spent() / money] if money else [])
        return max(shares, default=None)

    def _due(self, minutes: int, now: float) -> bool:
        """A window longer than an hour is read less often (a day's: every 24 minutes), because it takes every conversation in it."""
        key = (current_tenant(), minutes)
        if minutes > 60 and now - self._looked.get(key, 0.0) < minutes:  # minutes / 60, in seconds
            return False
        self._looked[key] = now
        return True

    def look_again(self) -> None:
        """After a rule changed: the next pass reads every window."""
        self._looked = {k: at for k, at in self._looked.items() if k[0] != current_tenant()}

    async def evaluate(self) -> list[dict[str, Any]]:
        now = self.clock()
        self.last_run = now
        book, rules = await self.book(), await self.rules()
        fired: list[dict[str, Any]] = []
        for name in set(book.active) - {r.name for r in rules if r.on}:  # switched off, or no longer in the file
            await self._forget(name, book)
        windows: dict[int, dict[str, Any] | None] = {}
        for rule in rules:
            if not rule.on:
                continue
            value: float | None
            if rule.metric == LIMIT:
                value, samples = await self._limit_used(), 1
            else:
                minutes = rule.window_minutes
                if minutes not in windows:
                    windows[minutes] = await self.insights.overview(now - minutes * 60, now) if self._due(minutes, now) else None
                if (overview := windows[minutes]) is None:
                    continue
                value, samples = METRICS[rule.metric](overview)
            cur = book.active.get(rule.name)
            e = {"event": "alert.fired", "rule": rule.name, "title": alert_words.title(rule.metric, rule.threshold), "metric": rule.metric, "severity": rule.severity,
                 "value": value, "threshold": rule.threshold, "samples": samples, "windowMinutes": rule.window_minutes, "at": now}
            if rule.breached(value, samples, cur is not None):
                e["detail"] = alert_words.fired(rule.metric, value, rule.threshold, rule.window_minutes, samples, rule.above)  # type: ignore[arg-type]
                reminder = cur is not None
                if cur is None:
                    cur = book.active[rule.name] = ActiveAlert(rule.name, now, now, value, samples, rule.severity)  # type: ignore[arg-type]
                cur.value, cur.samples = value, samples  # type: ignore[assignment]
                if reminder and now - cur.last_fired < rule.cooldown_minutes * 60:  # still bad: remind, but not every minute
                    continue
                cur.last_fired = now
                if self.state is not None:
                    await self.state.set_active(rule.name, cur.__dict__)
                if reminder:
                    e["detail"] += " This is still going on."
                await self._publish(e, book, cur.since)
                fired.append(e)
            elif cur is not None and (value is None or samples >= 1):
                await self._forget(rule.name, book)
                await self._publish({**e, "event": "alert.cleared", "detail": alert_words.cleared(rule.metric, value, rule.window_minutes)}, book, cur.since)
        return fired

    async def _forget(self, name: str, book: Book) -> None:
        del book.active[name]
        if self.state is not None:
            await self.state.clear_active(name)

    async def status(self) -> dict[str, Any]:
        book, rules = await self.book(), await self.rules()
        by_name = {r.name: r for r in rules}

        def now_firing(a: ActiveAlert) -> dict[str, Any]:
            r = by_name[a.rule]
            return {**a.__dict__, "title": alert_words.title(r.metric, r.threshold), "advice": alert_words.ADVICE[r.metric],
                    "detail": alert_words.fired(r.metric, a.value, r.threshold, r.window_minutes, a.samples, r.above)}

        return {"enabled": True, "lastRun": self.last_run, "webhook": self.notifier is not None, "rulesFromFile": self.from_file,
                "emails": await self.settings.emails() if self.settings is not None else [], "emailProblem": await self.mail.problem() if self.mail is not None else None,
                "rules": [rule_view(r) for r in rules], "active": [now_firing(a) for a in book.active.values() if a.rule in by_name],
                "recent": [{"title": e["rule"], **{k: v for k, v in e.items() if k != "_id"}} for e in book.events[-20:][::-1]],
                "undelivered": sum(1 for e in book.events if any((e.get(k) or {}).get("status") == "failed" for k in ("delivery", "email")))}


def rule_view(r: AlertRule) -> dict[str, Any]:
    return {"name": r.name, "title": alert_words.title(r.metric, r.threshold), "metric": r.metric, "above": r.above, "threshold": r.threshold, "windowMinutes": r.window_minutes,
            "minSamples": r.min_samples, "severity": r.severity, "cooldownMinutes": r.cooldown_minutes, "on": r.on}
