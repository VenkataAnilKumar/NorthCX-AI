"""What an admin decides about alerts in the app, per tenant: when each one is raised and who gets an email. When NORTHCX_ALERT_RULES names a file, its rules
apply and only the addresses can be changed here."""
from __future__ import annotations

from dataclasses import replace
from email.message import EmailMessage
from email.utils import formataddr
from typing import Any

from . import alert_words
from .alerts import LIMIT, AlertConfigError, AlertRule
from .budget_settings import TenantSetting
from .channels.email import ADDRESS_RE, Sender
from .channels.mailbox import Mailbox, MailboxError

MAX_ADDRESSES = 10
CHANGEABLE = ("on", "threshold", "window_minutes", "min_samples")


class AlertSettings(TenantSetting):
    KEY = "alerts"

    async def rules(self, defaults: list[AlertRule]) -> list[AlertRule]:
        """The rules with this tenant's changes."""
        changes = (await self.get() or {}).get("rules", {})
        return [replace(r, **changes.get(r.name, {})) for r in defaults]

    async def emails(self) -> list[str]:
        return (await self.get() or {}).get("emails", [])

    async def save_rule(self, rule: AlertRule, changes: dict[str, Any], by: str) -> AlertRule:
        """Raises AlertConfigError when the values make no sense."""
        new = replace(rule, **changes)
        if rule.metric == LIMIT:
            if (rule.threshold == 1) != (new.threshold == 1) or new.threshold > 1 or (new.window_minutes, new.min_samples) != (rule.window_minutes, rule.min_samples):
                raise AlertConfigError("For the daily AI limit, only the share that raises the first alert can be changed, up to 99%")
        elif not new.metric.endswith("seconds") and new.threshold > 1:
            raise AlertConfigError("Enter a share of at most 100%")
        now = await self.get() or {}
        await self.write({**now, "rules": {**now.get("rules", {}), rule.name: {k: getattr(new, k) for k in CHANGEABLE}}}, by)
        return new

    async def save_emails(self, addresses: list[str], refused: str | None, by: str) -> list[str]:
        """`refused` is the mailbox customers write to: an alert sent there would be answered by an agent."""
        clean = list(dict.fromkeys(a.strip().lower() for a in addresses))
        if len(clean) > MAX_ADDRESSES:
            raise AlertConfigError(f"Enter at most {MAX_ADDRESSES} addresses")
        for a in clean:
            if not ADDRESS_RE.match(a):
                raise AlertConfigError(f"'{a[:80]}' is not a full email address, such as you@example.com")
            if a == (refused or "").lower():
                raise AlertConfigError(f"Agents answer the mail sent to {a}. Choose an address that people read")
        await self.write({**(await self.get() or {}), "emails": clean}, by)
        return clean


class AlertMail:
    """Sends alerts by email, through the mailbox connected in the app or the mail server in the settings file."""

    def __init__(self, settings: AlertSettings, mailbox: Mailbox | None, in_file: tuple[Sender, str] | None = None):
        self.settings, self.mailbox, self.in_file = settings, mailbox, in_file

    async def source(self) -> tuple[Sender, str]:
        """The sender and its address. Raises MailboxError, which says what an admin can do."""
        if self.in_file is not None:
            return self.in_file
        if self.mailbox is None:
            raise MailboxError(501, "This server cannot send email.")
        sender, cfg = await self.mailbox.sender()
        return sender, cfg["address"]

    async def address(self) -> str | None:
        if self.in_file is not None:
            return self.in_file[1]
        cfg = await self.mailbox.get() if self.mailbox is not None else None
        return cfg["address"] if cfg else None

    async def problem(self) -> str | None:
        """Why no email can be sent now."""
        try:
            await self.source()
        except MailboxError as e:
            return str(e)
        return None

    async def recipients(self) -> list[str]:
        own = await self.address()
        return [a for a in await self.settings.emails() if a != own]

    async def send(self, e: dict[str, Any], to: str) -> None:
        sender, address = await self.source()
        over = e["event"] == "alert.cleared"
        msg = EmailMessage()
        msg["From"], msg["To"] = formataddr(("NorthCX alerts", address)), to
        msg["Subject"] = f"{'Over: ' if over else ''}{e['title']}"
        msg["Auto-Submitted"] = "auto-generated"  # so other robots do not answer
        advice = None if over else alert_words.ADVICE.get(e["metric"])
        msg.set_content("\n\n".join(p for p in (e["detail"], advice, "NorthCX sent this because an admin entered your address under Alerts. "
                                                "Please do not reply: answers go to the mailbox your customers write to.") if p) + "\n")
        await sender.send(msg)
