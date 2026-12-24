"""Personal-data detection for customer input and exported traces. Written for NorthCX; no third-party code."""
from __future__ import annotations

import re
from typing import Mapping

from ..guardrails import InputGuardrail, InputResult, _luhn

EMAIL = re.compile(r"\b[\w.%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b")
_CARD_RUN = re.compile(r"\b\d(?:[ -]?\d){12,18}\b")
_BUILTIN = {
    "SSN": ("enable_ssn_check", re.compile(r"\b\d{3}-\d{2}-\d{4}\b")),
    "Email": ("enable_email_check", EMAIL),
    # A phone number needs structure (separators or a leading +) so plain ten-digit order numbers are not flagged.
    "Phone": ("enable_phone_check", re.compile(r"(?:\+\d{1,3}[\s.-]?)?\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b")),
}


# What follows "password", "PIN" or "CVV". After ":" or "=" any value counts; after "is" or a space it has to look like a password, so
# "my password is expired" is left alone. That misses a password that is a plain word: "my password is sunshine".
_PASSWORD = re.compile(r"\b(?:password|pwd)(?:\s*(?P<sep>[:=])[ \t]*|(?:\s+(?:for|to|on|of)(?:\s+[\w-]+){1,4}?)?\s+(?:is|was)\s+|\s+)(?P<value>\S{4,})", re.I)
# "my password just in case they need it: Abc123". Only a value with small letters counts, so "password for order: ORD-1042" is left alone.
_PASSWORD_LATER = re.compile(r"\b(?i:password|pwd)(?:\s+[\w'-]+){1,8}?\s*(?P<sep>:)[ \t]*(?P<value>(?=\S*[a-z])(?=\S*(?:\d|[@#$%^&*_+=~!]|[a-z][A-Z]))\S{4,})")
_LOOKS_SECRET = re.compile(r"\d|[@#$%^&*_+=~!]|[a-z][A-Z]")
_ONE_TIME = re.compile(r"one[- ]time\s+$", re.I)  # the agent has to read a one-time code
_PIN = re.compile(r"\bpin(?:\s+number)?(?:\s*[:=]|\s+(?:is|was)\b)\s*(?P<value>\d{4,8})\b", re.I)  # not "pin code": in India that is a postal code
_CVV = re.compile(r"\bcv[vc]2?(?:\s+(?:number|code))?(?:\s*[:=]|\s+is\b)?\s*(?P<value>\d{3,4})\b", re.I)


def _mask_secrets(text: str) -> tuple[str, list[str]]:
    found: list[str] = []

    def hide(kind: str, m: "re.Match[str]") -> str:
        value = m["value"].strip(".,;!?\"'()")
        if not value.strip("*"):  # masked already
            return m[0]
        if kind == "Password" and (_ONE_TIME.search(m.string[:m.start()]) or not (m["sep"] or _LOOKS_SECRET.search(value))):
            return m[0]
        if kind not in found:
            found.append(kind)
        start = m.start("value") - m.start()
        return m[0][:start] + m["value"].replace(value, "*" * len(value))

    for kind, rx in (("Password", _PASSWORD), ("Password", _PASSWORD_LATER), ("PIN", _PIN), ("CVV", _CVV)):
        text = rx.sub(lambda m, kind=kind: hide(kind, m), text)
    return text, found


class PIIDetection(InputGuardrail):
    """Finds social security numbers, emails, phone numbers, payment card numbers (Luhn-checked), and the passwords, PINs and card
    security codes people type after those words, plus any custom patterns.
    With `mask_pii` the matches are replaced by asterisks and the message continues; otherwise the message is refused."""

    name = "pii-detection"

    def __init__(self, mask_pii: bool = True, enable_ssn_check: bool = True, enable_credit_card_check: bool = True,
                 enable_email_check: bool = True, enable_phone_check: bool = True,
                 enable_password_check: bool = True, custom_patterns: Mapping[str, "str | re.Pattern[str]"] | None = None):
        self.mask_pii = mask_pii
        switches = {"enable_ssn_check": enable_ssn_check, "enable_email_check": enable_email_check, "enable_phone_check": enable_phone_check}
        self.patterns: dict[str, re.Pattern[str]] = {kind: rx for kind, (flag, rx) in _BUILTIN.items() if switches[flag]}
        self.card, self.passwords = enable_credit_card_check, enable_password_check
        for kind, pat in (custom_patterns or {}).items():
            if isinstance(pat, str):
                pat = re.compile(pat)
            if not isinstance(pat, re.Pattern):
                raise TypeError(f"custom pattern '{kind}' must be a string or a compiled expression, not {type(pat).__name__}")
            self.patterns[kind] = pat

    def mask(self, text: str) -> tuple[str, list[str]]:
        """The text with every match replaced by asterisks, and the kinds of personal data that were found."""
        found: list[str] = []
        for kind, rx in self.patterns.items():
            text, n = rx.subn(lambda m: "*" * len(m.group(0)), text)
            if n:
                found.append(kind)
        if self.card:
            hit = False

            def hide(m: "re.Match[str]") -> str:
                nonlocal hit
                digits = re.sub(r"\D", "", m.group(0))
                if 13 <= len(digits) <= 19 and _luhn(digits):
                    hit = True
                    return "*" * len(m.group(0))
                return m.group(0)

            text = _CARD_RUN.sub(hide, text)
            if hit:
                found.append("Credit Card")
        if self.passwords:
            text, secrets = _mask_secrets(text)
            found += secrets
        return text, found

    async def check_input(self, text: str) -> InputResult:
        masked, found = self.mask(text)
        if not found:
            return InputResult(True)
        if self.mask_pii:
            return InputResult(True, reason=f"PII masked: {', '.join(found)}", text=masked)
        return InputResult(False, reason=f"Potential PII detected in input: {', '.join(found)}")
