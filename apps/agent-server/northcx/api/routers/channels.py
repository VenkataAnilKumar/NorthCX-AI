"""Routes for the customer channels: which are on and where they are set up, and the email channel an admin sets up in the app."""
from __future__ import annotations

from email.message import EmailMessage
from typing import Any

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from northcx.api.common import _err
from northcx.api.channel_responses import ChannelList, EmailChannelSettings, EmailTestSent
from northcx.api.deps import AppDeps
from northcx.api.models import EnabledBody
from northcx.api.setup_models import EmailChannelBody, EmailTestBody
from northcx.api.staff_responses import Deleted
from northcx.channels.email import ADDRESS_RE, SmtpError
from northcx.channels.mailbox import Mailbox, MailboxError


def register(app: FastAPI, d: AppDeps) -> None:
    record, actor = d.record, d.actor
    mailbox: Mailbox | None = d.runtime.mailbox

    def fail(e: MailboxError) -> JSONResponse:
        return _err(e.status, {400: "bad_request", 404: "not_found", 409: "conflict", 501: "not_configured"}[e.status], str(e))

    def in_settings_file() -> JSONResponse:
        return _err(409, "conflict", "Email is set in the server's settings file (NORTHCX_EMAIL_FROM), so it cannot be changed here.")

    async def busy(request: Request) -> JSONResponse | None:
        """Saving and testing sign in to a mail server, which must not become a way to guess passwords."""
        who = request.state.identity
        if not (await d.access.limiter.hit(f"channel:{who.key_id or 'open'}", 12))[0]:
            return d.too_many(60, "tries")
        return None

    async def view(box: Mailbox) -> dict[str, Any]:
        cfg, state = await box.get(), await box.state()
        return {"canStore": box.vault.enabled, "settings": cfg, "checkedAt": state.get("checkedAt"), "problem": state.get("problem") or state.get("notice"),
                "waiting": len(state.get("waiting", [])), "skipped": state.get("skipped", 0)}

    async def email_row() -> dict[str, Any]:
        cfg = await mailbox.get() if mailbox else None
        own = d.email.config if d.email else None
        return {"configured": bool(own or cfg), "source": "settings" if own else "app", "enabled": bool(own or cfg and cfg["enabled"]),
                "agents": [own.agent_id] if own else [cfg["agent"]] if cfg else [], "address": own.from_address if own else cfg["address"] if cfg else None,
                "problem": (await view(mailbox))["problem"] if mailbox and cfg and cfg["enabled"] else None,
                "lastReceivedAt": await (d.email.repo if d.email else mailbox.repo).last_received() if own or cfg else None}

    async def phone_row(channel: Any, setup: Any = None) -> dict[str, Any]:
        if channel is None and setup is not None:
            cfg = await setup.get()
            return {"configured": cfg is not None, "source": "app", "enabled": cfg is not None and cfg["enabled"], "agents": [cfg["agent"]] if cfg else [],
                    "address": cfg["number"] if cfg else None, "problem": await setup.problem() if cfg and cfg["enabled"] else None,
                    "lastReceivedAt": await setup.repo.last_received(setup.prefix) if cfg else None}
        if channel is None:
            return {"configured": False, "enabled": False}
        configs = getattr(channel, "configs", {None: channel.config})
        return {"configured": True, "enabled": True, "agents": sorted({c.agent_id for c in configs.values()}), "lastReceivedAt": await channel.repo.last_received(channel.PREFIX)}

    @app.get("/v1/channels", responses={200: {"model": ChannelList}})
    async def channels_status() -> Any:
        """The customer channels: which are on, who set them up, which agent answers and when the last message arrived. Never any credential."""
        base = {"source": "settings", "agents": [], "address": None, "lastReceivedAt": None, "problem": None}
        voice = {"configured": d.voice is not None, "enabled": d.voice is not None, "agents": [d.voice.agent_id] if d.voice else []}
        return {"channels": [
            {**base, "id": "web", "label": "Website chat", "configured": True, "enabled": True, "inbound": "/v1/agents/{agent}/chat"},
            {**base, "id": "email", "label": "Email", "inbound": "/v1/channels/email/inbound", **await email_row()},
            {**base, "id": "sms", "label": "SMS", "inbound": "/channels/sms/twilio", **await phone_row(d.sms, d.runtime.sms_setup)},
            {**base, "id": "whatsapp", "label": "WhatsApp", "inbound": "/channels/whatsapp/meta", **await phone_row(d.whatsapp, d.runtime.whatsapp_setup)},
            {**base, "id": "telegram", "label": "Telegram", "inbound": "/channels/telegram/webhook", **await phone_row(d.telegram)},
            {**base, "id": "voice", "label": "Phone calls", "inbound": "/v1/voice/stream", **voice},
        ]}

    @app.get("/v1/channels/email", responses={200: {"model": EmailChannelSettings}})
    async def email_settings() -> Any:
        """How email is set up in the app, and how reading the mailbox goes. Never the password."""
        return await view(mailbox) if mailbox else in_settings_file()

    @app.put("/v1/channels/email", responses={200: {"model": EmailChannelSettings}})
    async def save_email(body: EmailChannelBody, request: Request) -> Any:
        """Sign in to both mail servers and, if that works, save the settings and start answering mail that arrives from now on."""
        if mailbox is None:
            return in_settings_file()
        if refused := await busy(request):
            return refused
        try:
            cfg = await mailbox.save(body.model_dump(exclude={"password"}), body.password, actor(request, None))
        except MailboxError as e:
            await record(request, "channel.save", "email", "failed", reason=str(e)[:200])
            return fail(e)
        await record(request, "channel.save", "email", address=cfg["address"], agent=cfg["agent"], reading=cfg["imapHost"], sending=cfg["smtpHost"], newPassword=bool(body.password))
        return await view(mailbox)

    @app.post("/v1/channels/email/enabled", responses={200: {"model": EmailChannelSettings}})
    async def switch_email(body: EnabledBody, request: Request) -> Any:
        """Switch email off, which is immediate, or on again. Mail that arrived while it was off is not answered."""
        if mailbox is None:
            return in_settings_file()
        try:
            await mailbox.switch(body.enabled, actor(request, None))
        except MailboxError as e:
            return fail(e)
        await record(request, "channel.enable" if body.enabled else "channel.disable", "email")
        return await view(mailbox)

    @app.post("/v1/channels/email/test", responses={200: {"model": EmailTestSent}})
    async def test_email(body: EmailTestBody, request: Request) -> Any:
        """Send a short message to an address, to see that it arrives."""
        if mailbox is None:
            return in_settings_file()
        to = body.to.strip()
        if not ADDRESS_RE.match(to):
            return _err(400, "bad_request", "Enter the full email address, such as you@example.com.")
        if refused := await busy(request):
            return refused
        try:
            sender, cfg = await mailbox.sender(even_if_off=True)
            msg = EmailMessage()
            msg["From"], msg["To"], msg["Subject"] = cfg["address"], to, "Test from NorthCX"
            msg["Auto-Submitted"] = "auto-generated"
            msg.set_content("This is a test. NorthCX can send email from this address.\n")
            await sender.send(msg)
        except MailboxError as e:
            return fail(e)
        except SmtpError as e:
            return _err(502, "not_sent", f"The mail server did not take the message: {e}")
        await record(request, "channel.test", "email")
        return {"sent": True}

    @app.delete("/v1/channels/email", responses={200: {"model": Deleted}})
    async def remove_email(request: Request) -> Any:
        """Stop answering email and delete the settings and the password. Conversations stay."""
        if mailbox is None:
            return in_settings_file()
        try:
            await mailbox.remove()
        except MailboxError as e:
            return fail(e)
        await record(request, "channel.remove", "email")
        return {"deleted": True}
