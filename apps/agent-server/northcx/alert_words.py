"""What each alert says, in the same words on the page, in an email and in the webhook's `detail`. None of it comes from a conversation."""
from __future__ import annotations

TITLES = {
    "error_rate": "Answers are failing",
    "escalation_rate": "Many customers go to a person",
    "guardrail_block_rate": "Safety rules step in often",
    "tool_error_rate": "Actions are failing",
    "fallback_model_rate": "The backup AI model is in use",
    "p95_latency_seconds": "Answers are slow",
    "daily_limit_used": "The daily AI limit is nearly used",
    "routine": "An automation raised an alert",
    "test": "A test",
}
LIMIT_REACHED = "The daily AI limit is used up"

# What was measured. {v} is the figure, {w} the period.
MEASURED = {
    "error_rate": "{v} of answers failed in {w}",
    "escalation_rate": "{v} of answers ended with a handover to a person in {w}",
    "guardrail_block_rate": "Safety rules stepped in on {v} of answers in {w}",
    "tool_error_rate": "An action failed in {v} of the answers that used one in {w}",
    "fallback_model_rate": "A backup model gave {v} of the AI's answers in {w}",
    "p95_latency_seconds": "1 in 20 answers took {v} or longer in {w}",
}

ADVICE = {
    "error_rate": "Look at the latest failed ones under Conversations, and check your AI provider's status page.",
    "escalation_rate": "Analytics shows why conversations went to a person.",
    "guardrail_block_rate": "Read the latest conversations: someone may be trying to misuse an agent, or a rule may be too strict.",
    "tool_error_rate": "Check under Connections that the shop and other systems still work.",
    "fallback_model_rate": "The main AI model does not answer. Check your provider's status page and your account there.",
    "p95_latency_seconds": "Check your AI provider's status page. If it stays slow, try a faster model.",
    "daily_limit_used": "AI costs shows what used it. An admin can raise the limit there.",
}


def title(metric: str, threshold: float | None) -> str:
    return LIMIT_REACHED if metric == "daily_limit_used" and threshold == 1 else TITLES[metric]


def figure(metric: str, value: float) -> str:
    return f"{value:.3g} seconds" if metric.endswith("seconds") else f"{value * 100:.3g}%"


def period(minutes: int) -> str:
    if minutes % 60:
        return f"the last {minutes} minutes"
    return "the last hour" if minutes == 60 else f"the last {minutes // 60} hours"


def fired(metric: str, value: float, threshold: float, minutes: int, samples: int, above: bool = True) -> str:
    if metric == "daily_limit_used":
        return ("Today's AI limit is used up. New messages go to a person until midnight UTC, or until an admin raises the limit." if value >= 1 else
                f"{figure(metric, value)} of today's AI limit is used. Once it is used up, new messages go to a person until midnight UTC.")
    said = MEASURED[metric].format(v=figure(metric, value), w=period(minutes))
    return f"{said}. The {'limit' if above else 'lowest accepted'} is {figure(metric, threshold)}, and {samples:,} were counted."


def cleared(metric: str, value: float | None, minutes: int) -> str:
    if metric == "daily_limit_used":
        return "Over: there is no daily AI limit any more." if value is None else f"Over: {figure(metric, value)} of today's AI limit is used."
    if value is None:
        return f"Over: nothing was counted in {period(minutes)}."
    said = MEASURED[metric].format(v=figure(metric, value), w=period(minutes))
    return f"Over: {said[0].lower()}{said[1:]}."
