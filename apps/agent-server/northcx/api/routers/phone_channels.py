"""Routes for SMS and WhatsApp as an admin sets them up in the app."""
from __future__ import annotations

from typing import Any

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from northcx.api.channel_responses import PhoneChannelSettings
from northcx.api.common import _err
from northcx.api.deps import AppDeps
from northcx.api.models import EnabledBody
from northcx.api.setup_models import SmsChannelBody, WhatsAppChannelBody
from northcx.api.staff_responses import Deleted
from northcx.channels.phone import PhoneError, PhoneSetup

ANSWER: dict[int | str, dict[str, Any]] = {200: {"model": PhoneChannelSettings}}


def register(app: FastAPI, d: AppDeps) -> None:
    record, actor = d.record, d.actor
    sms, whatsapp = d.runtime.sms_setup, d.runtime.whatsapp_setup

    def fail(e: PhoneError) -> JSONResponse:
        return _err(e.status, {400: "bad_request", 404: "not_found", 409: "conflict", 501: "not_configured", 502: "service_unavailable"}[e.status], str(e))

    def in_settings_file(setting: str) -> JSONResponse:
        return _err(409, "conflict", f"This channel is set in the server's settings file ({setting}), so it cannot be changed here.")

    async def view(setup: PhoneSetup) -> dict[str, Any]:
        cfg = await setup.get()
        return {"canStore": setup.vault.enabled, "problem": await setup.problem(),
                "settings": cfg and {"verifyToken": None, **cfg, "webhook": cfg["publicAddress"] + setup.path}}

    async def save(setup: PhoneSetup, request: Request, data: dict[str, Any], secrets: dict[str, str | None]) -> Any:
        if not (await d.access.limiter.hit(f"channel:{request.state.identity.key_id or 'open'}", 12))[0]:  # saving must not become a way to guess secrets
            return d.too_many(60, "tries")
        try:
            cfg = await setup.save(data, secrets, actor(request, None))
        except PhoneError as e:
            await record(request, "channel.save", setup.name, "failed", reason=str(e)[:200])
            return fail(e)
        await record(request, "channel.save", setup.name, number=cfg["number"], agent=cfg["agent"], address=cfg["publicAddress"], newSecret=any(secrets.values()))
        return await view(setup)

    async def switch(setup: PhoneSetup, request: Request, enabled: bool) -> Any:
        try:
            await setup.switch(enabled, actor(request, None))
        except PhoneError as e:
            return fail(e)
        await record(request, "channel.enable" if enabled else "channel.disable", setup.name)
        return await view(setup)

    async def remove(setup: PhoneSetup, request: Request) -> Any:
        try:
            await setup.remove()
        except PhoneError as e:
            return fail(e)
        await record(request, "channel.remove", setup.name)
        return {"deleted": True}

    @app.get("/v1/channels/sms", responses=ANSWER)
    async def sms_settings() -> Any:
        """How SMS is set up in the app. Never the auth token."""
        return await view(sms) if sms else in_settings_file("NORTHCX_SMS_NUMBER")

    @app.put("/v1/channels/sms", responses=ANSWER)
    async def save_sms(body: SmsChannelBody, request: Request) -> Any:
        """Ask Twilio whether the account has this number and, if so, save it. Leave the token out to keep the stored one."""
        return await save(sms, request, body.model_dump(exclude={"token"}), {"token": body.token}) if sms else in_settings_file("NORTHCX_SMS_NUMBER")

    @app.post("/v1/channels/sms/enabled", responses=ANSWER)
    async def switch_sms(body: EnabledBody, request: Request) -> Any:
        """Switch SMS off, which is immediate, or on again. Texts that arrive while it is off are not answered."""
        return await switch(sms, request, body.enabled) if sms else in_settings_file("NORTHCX_SMS_NUMBER")

    @app.delete("/v1/channels/sms", responses={200: {"model": Deleted}})
    async def remove_sms(request: Request) -> Any:
        """Stop answering texts and delete the settings and the auth token. Conversations stay."""
        return await remove(sms, request) if sms else in_settings_file("NORTHCX_SMS_NUMBER")

    @app.get("/v1/channels/whatsapp", responses=ANSWER)
    async def whatsapp_settings() -> Any:
        """How WhatsApp is set up in the app. Never the access token or the app secret."""
        return await view(whatsapp) if whatsapp else in_settings_file("NORTHCX_WHATSAPP_PHONE_ID")

    @app.put("/v1/channels/whatsapp", responses=ANSWER)
    async def save_whatsapp(body: WhatsAppChannelBody, request: Request) -> Any:
        """Ask Meta whether the values are right and, if so, save them. Leave the secrets out to keep the stored ones."""
        if whatsapp is None:
            return in_settings_file("NORTHCX_WHATSAPP_PHONE_ID")
        return await save(whatsapp, request, body.model_dump(exclude={"token", "appSecret"}), {"token": body.token, "app_secret": body.appSecret})

    @app.post("/v1/channels/whatsapp/enabled", responses=ANSWER)
    async def switch_whatsapp(body: EnabledBody, request: Request) -> Any:
        """Switch WhatsApp off, which is immediate, or on again. Messages that arrive while it is off are not answered."""
        return await switch(whatsapp, request, body.enabled) if whatsapp else in_settings_file("NORTHCX_WHATSAPP_PHONE_ID")

    @app.delete("/v1/channels/whatsapp", responses={200: {"model": Deleted}})
    async def remove_whatsapp(request: Request) -> Any:
        """Stop answering WhatsApp messages and delete the settings and the secrets. Conversations stay."""
        return await remove(whatsapp, request) if whatsapp else in_settings_file("NORTHCX_WHATSAPP_PHONE_ID")
