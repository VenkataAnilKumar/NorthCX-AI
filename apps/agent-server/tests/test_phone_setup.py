"""SMS and WhatsApp set up in the app: stand-ins for Twilio and Meta check requests and sign messages the way those services document it."""
import hashlib
import hmac
import json
from urllib.parse import parse_qsl, urlencode

import httpx
import pytest
from fastapi.testclient import TestClient

from examples.support_agent import support_agent
from northcx.access import AccessControl
from northcx.audit import InMemoryAudit
from northcx.budget_settings import InMemorySettings
from northcx.channels.phone import PhoneError, SmsSetup, WhatsAppSetup
from northcx.channels.sms import InMemorySmsRepo, TwilioProvider
from northcx.llm import ScriptedLLM, text
from northcx.notify import CompositeNotifier
from northcx.outbox import Outbox
from northcx.residency import build_report, parse_policy, with_flows
from northcx.runtime import Runtime
from northcx.server import create_app
from northcx.store import InMemoryStore
from northcx.tenancy import TENANT
from northcx.trace import TraceStore
from northcx.vault import InMemorySecrets, Vault
from tests.test_sms import JANE, OURS, inbound
from tests.test_whatsapp import payload, sign

KEY = "admin-key-for-the-phone-tests-00000"
SID, TOKEN = "AC" + "0a" * 16, "twilio-token-1"
PHONE_ID, ACCESS, APP_SECRET = "109876543210", "meta-token-1", "meta-app-secret-1"
SMS = {"account": SID, "number": "+1 (415) 555-0100", "agent": "support", "publicAddress": "hooks.shop.example"}
WHATSAPP = {"account": PHONE_ID, "agent": "support", "publicAddress": "https://hooks.shop.example/"}
SMS_HOOK, WA_HOOK = "/channels/sms/twilio", "/channels/whatsapp/meta"


class Services:
    """Twilio's and Meta's side of the API."""

    def __init__(self):
        self.token, self.numbers, self.sent, self.down = TOKEN, {OURS: True, "+14155550199": False}, [], False

    def __call__(self, r: httpx.Request) -> httpx.Response:
        if self.down:
            return httpx.Response(503, text="busy")
        return self.twilio(r) if r.url.host == "api.twilio.com" else self.meta(r)

    def twilio(self, r):
        if r.headers["authorization"] != httpx.BasicAuth(SID, self.token)._auth_header or f"/Accounts/{SID}/" not in r.url.path:
            return httpx.Response(401, json={"code": 20003, "message": "Authenticate"})
        if r.method == "GET":
            number = r.url.params["PhoneNumber"]
            return httpx.Response(200, json={"incoming_phone_numbers": [{"phone_number": n, "capabilities": {"voice": True, "sms": sms}} for n, sms in self.numbers.items() if n == number]})
        form = dict(parse_qsl(r.content.decode()))
        self.sent.append((form["To"], form["From"], form["Body"]))
        return httpx.Response(201, json={"sid": f"SM{len(self.sent)}"})

    def meta(self, r):
        assert r.url.host == "graph.facebook.com"
        if r.headers["authorization"] != f"Bearer {ACCESS}":
            return httpx.Response(401, json={"error": {"message": "Error validating access token", "code": 190}})
        if r.method == "GET":
            if r.url.params["appsecret_proof"] != hmac.new(APP_SECRET.encode(), ACCESS.encode(), hashlib.sha256).hexdigest():
                return httpx.Response(400, json={"error": {"message": "Invalid appsecret_proof provided in the API argument", "code": 100}})
            if not r.url.path.endswith(f"/{PHONE_ID}"):
                return httpx.Response(400, json={"error": {"message": "Unsupported get request. Object does not exist", "code": 100}})
            return httpx.Response(200, json={"display_phone_number": "+1 415-555-0111", "id": PHONE_ID})
        body = json.loads(r.content)
        self.sent.append((body["to"], PHONE_ID, body["text"]["body"]))
        return httpx.Response(200, json={"messages": [{"id": "wamid.out"}]})


def world(*answers, master="m" * 40):
    services, repo, settings, vault = Services(), InMemorySmsRepo(), InMemorySettings(), Vault(InMemorySecrets(), master)
    transport = httpx.MockTransport(services)
    sms, whatsapp = SmsSetup(settings, vault, repo, transport=transport), WhatsAppSetup(settings, vault, repo, transport=transport)
    rt = Runtime(ScriptedLLM([text(a) for a in answers]), InMemoryStore(), TraceStore(), outbox=Outbox(notifier=CompositeNotifier(sms, whatsapp)))
    rt.sms_setup, rt.whatsapp_setup, audit = sms, whatsapp, InMemoryAudit()
    client = TestClient(create_app(rt, rt.traces, {"support": support_agent()}, access=AccessControl(bootstrap_key=KEY), audit=audit))
    client.headers["authorization"] = f"Bearer {KEY}"
    return client, services, rt, audit


def said(r):
    return r.status_code, r.json()["error"]["message"]


def text_in(client, token=TOKEN, url="https://hooks.shop.example" + SMS_HOOK, **message):
    form = inbound(**message)
    return client.post(SMS_HOOK, content=urlencode(form), headers={"authorization": "", "x-twilio-signature": TwilioProvider(SID, token).expected_signature(url, form)})


def whatsapp_in(client, secret=APP_SECRET, **message):
    raw = json.dumps(payload(**message)).encode()
    return client.post(WA_HOOK, content=raw, headers={"authorization": "", "x-hub-signature-256": sign(raw, secret)})


def test_a_signed_text_is_answered_and_a_wrongly_signed_one_is_refused():
    client, services, _, _ = world("It ships tomorrow.")
    with client:
        assert text_in(client).status_code == 501                                                         # not set up yet
        got = client.put("/v1/channels/sms", json={**SMS, "token": TOKEN}).json()["settings"]
        assert (got["number"], got["webhook"], got["verifyToken"], got["enabled"]) == (OURS, "https://hooks.shop.example" + SMS_HOOK, None, True)
        assert text_in(client, token="another").status_code == 403
        assert text_in(client, url="https://elsewhere.example" + SMS_HOOK).status_code == 403
        assert services.sent == []
        assert text_in(client).status_code == 200
        assert services.sent == [(JANE, OURS, "It ships tomorrow.")]
        assert text_in(client).status_code == 200 and len(services.sent) == 1                               # Twilio sends the same one again


def test_a_signed_whatsapp_message_is_answered_and_a_wrongly_signed_one_is_refused():
    client, services, _, _ = world("It ships tomorrow.")
    with client:
        got = client.put("/v1/channels/whatsapp", json={**WHATSAPP, "token": ACCESS, "appSecret": APP_SECRET}).json()["settings"]
        assert (got["number"], got["webhook"]) == ("+1 415-555-0111", "https://hooks.shop.example" + WA_HOOK)
        ask = {"hub.mode": "subscribe", "hub.challenge": "42"}
        assert client.get(WA_HOOK, params={**ask, "hub.verify_token": got["verifyToken"]}, headers={"authorization": ""}).text == "42"
        assert client.get(WA_HOOK, params={**ask, "hub.verify_token": "guess"}, headers={"authorization": ""}).status_code == 403
        assert whatsapp_in(client, secret="another").status_code == 403 and services.sent == []
        assert whatsapp_in(client).status_code == 200
        assert services.sent == [("14155550123", PHONE_ID, "It ships tomorrow.")]
        again = client.put("/v1/channels/whatsapp", json=WHATSAPP).json()["settings"]
        assert again["verifyToken"] == got["verifyToken"]                                                 # Meta keeps the one the admin entered there


def test_what_the_service_does_not_accept_is_not_saved():
    client, _, _, _ = world()
    with client:
        def sms(**change):
            return said(client.put("/v1/channels/sms", json={**SMS, "token": TOKEN, **change}))

        def whatsapp(**change):
            return said(client.put("/v1/channels/whatsapp", json={**WHATSAPP, "token": ACCESS, "appSecret": APP_SECRET, **change}))
        assert sms(token="wrong") == (400, "Twilio refused the Account SID or the auth token. Check both.")
        assert "does not have the number +14155550188" in sms(number="+14155550188")[1]
        assert "cannot send and receive texts" in sms(number="+14155550199")[1]
        assert sms(token=None) == (400, "Enter the auth token.")
        assert "country code" in sms(number="4155550100")[1] and "starts with AC" in sms(account="SK123")[1]
        assert "has a space" in sms(token="two words")[1]
        assert "no agent called 'sales'" in sms(agent="sales")[1]
        assert "Meta refused the access token" in whatsapp(token="wrong")[1]
        assert "app secret does not belong" in whatsapp(appSecret="wrong")[1]
    client, services, _, _ = world()                                                                      # a new one: an admin has 12 tries a minute
    with client:
        assert "does not know this phone number ID" in said(client.put("/v1/channels/whatsapp", json={**WHATSAPP, "account": "555555", "token": ACCESS, "appSecret": APP_SECRET}))[1]
        assert said(client.put("/v1/channels/whatsapp", json={**WHATSAPP, "token": ACCESS})) == (400, "Enter the app secret.")
        services.down = True
        assert client.put("/v1/channels/sms", json={**SMS, "token": TOKEN}).status_code == 502
        assert client.get("/v1/channels/sms").json()["settings"] is None and client.get("/v1/channels/whatsapp").json()["settings"] is None


@pytest.mark.parametrize("address", ["http://hooks.shop.example", "https://hooks.shop.example/path", "https://hooks.shop.example:8443", "https://me:pw@hooks.shop.example",
                                     "localhost", "https://[", "https://10.0.0.5"])
def test_the_public_address_must_be_one_the_services_can_use(address):
    client, _, _, _ = world()
    with client:
        assert "looks like https://hooks.example.com" in said(client.put("/v1/channels/sms", json={**SMS, "token": TOKEN, "publicAddress": address}))[1]


def test_guessing_secrets_through_the_form_is_limited():
    client, _, _, _ = world()
    with client:
        assert [client.put("/v1/channels/sms", json={**SMS, "token": f"guess-{n}"}).status_code for n in range(13)] == [400] * 12 + [429]


def test_no_answer_audit_entry_or_setting_holds_a_secret():
    client, _, rt, audit = world()
    with client:
        answers = [client.put("/v1/channels/sms", json={**SMS, "token": TOKEN}), client.put("/v1/channels/whatsapp", json={**WHATSAPP, "token": ACCESS, "appSecret": APP_SECRET}),
                   client.get("/v1/channels/sms"), client.get("/v1/channels/whatsapp"), client.get("/v1/channels"), client.get("/v1/audit"),
                   client.post("/v1/channels/sms/enabled", json={"enabled": False}), client.delete("/v1/channels/whatsapp")]
        assert [a.status_code for a in answers] == [200] * 8
        everything = "".join(a.text for a in answers) + repr(vars(rt.sms_setup.settings)) + repr(vars(rt.sms_setup.vault.repo))
        assert not [s for s in (TOKEN, ACCESS, APP_SECRET) if s in everything]
        log = client.get("/v1/audit").json()
        actions = [(e["action"], e["target"]) for e in log["entries"]]
        assert {("channel.save", "sms"), ("channel.save", "whatsapp"), ("channel.disable", "sms"), ("channel.remove", "whatsapp")} <= set(actions)


async def test_switched_off_nobody_is_answered_and_replies_wait():
    client, services, rt, _ = world("First.", "Second.")
    with client:
        client.put("/v1/channels/sms", json={**SMS, "token": TOKEN})
        text_in(client)
        client.post("/v1/channels/sms/enabled", json={"enabled": False})
        assert text_in(client, sid="SM2").status_code == 200 and len(services.sent) == 1
        assert not client.get("/v1/channels").json()["channels"][2]["enabled"]
        client.post("/v1/channels/sms/enabled", json={"enabled": True})
        text_in(client, sid="SM3")
        assert services.sent[-1] == (JANE, OURS, "Second.")
        assert client.delete("/v1/channels/sms").json() == {"deleted": True}
        assert text_in(client, sid="SM4").status_code == 501
        assert client.post("/v1/channels/sms/enabled", json={"enabled": True}).status_code == 404


def test_a_reply_that_is_not_taken_is_shown_and_sent_later():
    client, services, rt, _ = world("It ships tomorrow.", "Yes.")
    with client:
        client.put("/v1/channels/sms", json={**SMS, "token": TOKEN})
        services.down = True
        text_in(client)
        row = next(c for c in client.get("/v1/channels").json()["channels"] if c["id"] == "sms")
        assert row["problem"].startswith("Twilio did not take the last reply") and row["address"] == OURS and row["lastReceivedAt"]
        services.down = False
        text_in(client, sid="SM2")
        assert client.get("/v1/channels/sms").json()["problem"] is None


def test_a_new_token_works_at_once_and_the_old_one_no_longer_does():
    client, services, _, _ = world("One.", "Two.")
    with client:
        client.put("/v1/channels/sms", json={**SMS, "token": TOKEN})
        services.token = "twilio-token-2"
        assert client.put("/v1/channels/sms", json=SMS).status_code == 400                                 # the stored one is out of date
        assert client.put("/v1/channels/sms", json={**SMS, "token": "twilio-token-2"}).status_code == 200
        assert text_in(client).status_code == 403 and text_in(client, token="twilio-token-2").status_code == 200


def test_without_a_master_key_nothing_can_be_stored():
    client, _, _, _ = world(master=None)
    with client:
        assert client.get("/v1/channels/sms").json() == {"canStore": False, "settings": None, "problem": None}
        assert "NORTHCX_MASTER_KEY" in said(client.put("/v1/channels/sms", json={**SMS, "token": TOKEN}))[1]


def test_a_channel_from_the_settings_file_cannot_be_changed_in_the_app():
    client, _, rt, _ = world()
    rt.sms_setup = rt.whatsapp_setup = None
    client = TestClient(create_app(rt, rt.traces, {"support": support_agent()}, access=AccessControl(bootstrap_key=KEY)), headers={"authorization": f"Bearer {KEY}"})
    with client:
        assert "NORTHCX_SMS_NUMBER" in said(client.put("/v1/channels/sms", json={**SMS, "token": TOKEN}))[1]
        assert "NORTHCX_WHATSAPP_PHONE_ID" in said(client.get("/v1/channels/whatsapp"))[1]


def test_the_health_page_knows_channels_set_up_in_the_app():
    client, _, _, _ = world()
    with client:
        def state():
            return next(c["status"] for c in client.get("/v1/system/health").json()["checks"] if c["name"] == "Channel: SMS")
        before = state()
        client.put("/v1/channels/sms", json={**SMS, "token": TOKEN})
        assert (before, state()) == ("not_set_up", "ok")


async def test_the_location_rules_count_and_the_report_names_both_services():
    client, _, rt, _ = world()
    strict = parse_policy("region: eu\nallowed_regions: [eu]\nstrict: true\nhosts:\n- {match: graph.facebook.com, region: eu}\n")
    with client:
        rt.sms_setup.policy = rt.whatsapp_setup.policy = strict
        assert "do not allow api.twilio.com" in said(client.put("/v1/channels/sms", json={**SMS, "token": TOKEN}))[1]
        assert client.put("/v1/channels/whatsapp", json={**WHATSAPP, "token": ACCESS, "appSecret": APP_SECRET}).status_code == 200
        report = with_flows(build_report({}, strict), await rt.whatsapp_setup.flows() + await rt.sms_setup.flows(), strict)
        assert [(f["host"], f["status"]) for f in report["flows"]] == [("graph.facebook.com", "ok")]


async def test_organizations_sharing_a_server_cannot_set_up_a_phone():
    _, _, rt, _ = world()
    token = TENANT.set("other")
    try:
        with pytest.raises(PhoneError, match="several organizations"):
            await rt.sms_setup.save(SMS, {"token": TOKEN}, "ana")
    finally:
        TENANT.reset(token)
