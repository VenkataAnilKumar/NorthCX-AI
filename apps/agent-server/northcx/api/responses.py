"""Response bodies of the Agent API routes that are typed so far (the stability rule in docs/api-design.md covers them).

The models describe a response in the API reference; they do not filter or validate what a route sends (extra fields pass through),
so adding a field to a route never needs a change here. A field listed here is always present; `None` is allowed where the route sends null.
tests/test_agent_api_responses.py checks the real responses against them.
scripts/gen_app_types.py writes the web app's types from them, descriptions included.
"""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class Response(BaseModel):
    model_config = ConfigDict(extra="allow")


class Rate(Response):
    numerator: int
    denominator: int
    value: float | None = Field(description="Null when there is nothing to divide by.")


class PendingApproval(Response):
    id: str
    tool: str
    input: Any
    reason: str


class ChatResponse(Response):
    reply: str
    status: str
    traceId: str
    pendingApprovals: list[PendingApproval]
    choices: list[str] = []
    handoffId: str | None
    agentVersion: int | None


ApprovalState = Literal["pending", "approved", "rejected", "expired", "executing", "executed", "failed", "interrupted"]


class Approval(Response):
    """Field names here are snake_case, as the route has always sent them."""
    id: str
    trace_id: str
    session_id: str
    tool: str
    input: Any
    reason: str
    agent_id: str
    customer_id: str | None
    state: ApprovalState = Field(description="An approved action goes on to `executing`, then `executed` or `failed`. It becomes `interrupted` when the server stopped "
                                             "before it finished: nobody knows whether it happened until a person looks.")
    created_at: float
    decided_by: str | None
    decided_at: float | None
    note: str | None
    result: Any = Field(description="What the action returned, once it ran.")


class ApprovalList(Response):
    approvals: list[Approval]


class ApprovalResume(Response):
    """How the agent carried on with the customer; `error` when it could not."""
    reply: str | None = None
    status: str | None = None
    traceId: str | None = None
    error: str | None = None


class ApprovalDecision(Approval):
    resume: ApprovalResume


class ApprovalExpiry(Response):
    expired: list[str]


class Handoff(Response):
    id: str
    sessionId: str
    traceId: str
    agentId: str
    customerId: str | None
    trigger: str
    reason: str
    topics: list[str]
    state: str
    createdAt: float
    resolvedBy: str | None
    resolvedAt: float | None
    note: str | None
    summary: str | None
    queue: str
    afterHours: bool


class HandoffDetail(Handoff):
    package: dict[str, Any]


class HandoffList(Response):
    handoffs: list[Handoff]


class HandoffInbox(Response):
    configured: bool
    deliveries: list[dict[str, Any]]


class HandoffReply(Response):
    sent: bool
    messageId: int


class TraceSummary(Response):
    id: str
    agentId: str
    sessionId: str
    events: int
    status: str
    startedAt: float | None
    tools: list[str]
    agentVersion: int | None
    environment: str


class TraceList(Response):
    traces: list[TraceSummary]


class TraceEvent(Response):
    t: float
    type: str
    data: dict[str, Any]


class Trace(Response):
    """The full record of one turn. Field names are snake_case, as the route has always sent them."""
    id: str
    agent_id: str
    session_id: str
    events: list[TraceEvent]
    agent_version: int | None
    environment: str


class TraceExports(Response):
    configured: bool
    deliveries: list[dict[str, Any]]


class OutboxMessage(Response):
    id: int
    kind: str
    createdAt: float


class Outbox(Response):
    messages: list[OutboxMessage]


class Attachment(Response):
    id: str
    name: str
    kind: str
    mediaType: str
    size: int
    sha256: str
    createdAt: float


class Attachments(Response):
    attachments: list[Attachment]


class SessionTags(Response):
    sessionId: str
    tags: list[str]


class TagAdded(SessionTags):
    tag: str
    added: bool


class TagRemoved(Response):
    removed: bool
    tags: list[str]


class TranscriptLine(Response):
    model_config = ConfigDict(extra="allow", populate_by_name=True)
    from_: str = Field(alias="from")  # `from` is a Python keyword
    text: str


class TranscriptTurn(Response):
    id: str
    status: str
    tools: list[str]
    startedAt: float | None
    agentVersion: int | None
    environment: str


class TranscriptHandoff(Response):
    id: str
    trigger: str
    state: str
    queue: str
    reason: str


class ConversationReview(Response):
    """A colleague's verdict on one conversation."""
    verdict: Literal["correct", "wrong"]
    handoff: Literal["needed", "unneeded", "not_applicable"]
    failures: list[str] = Field(description="What went wrong; empty when the agent was right.")
    note: str
    reviewer: str
    reviewedAt: float


class Transcript(Response):
    sessionId: str
    transcript: list[TranscriptLine]
    tags: list[str]
    traces: list[TranscriptTurn]
    handoffs: list[TranscriptHandoff]
    rating: int | None
    review: ConversationReview | None


class ConversationSummary(Response):
    """One conversation in a list. Personal data in the two messages is masked."""
    sessionId: str
    agentId: str
    environment: str
    turns: int
    startedAt: float
    endedAt: float
    lastStatus: str = Field(description="How the agent's last turn ended.")
    firstMessage: str
    lastReply: str
    language: str | None
    handedOff: bool
    handoffTriggers: list[str]
    rating: int | None
    tags: list[str]
    traceIds: list[str]


class ConversationList(Response):
    conversations: list[ConversationSummary]


class ConversationErased(Response):
    removed: dict[str, int] = Field(description="What was deleted, by kind.")


# ---- figures ----
class ResolutionFirm(Rate):
    reopened: int
    checkable: int
    windowDays: float


class Latency(Response):
    """Seconds."""
    p50: float | None
    p95: float | None = Field(description="The slowest 1 in 20 took this long or longer.")
    samples: int


class TokenUse(Response):
    total: int
    perConversation: int | None
    modelCalls: int


class HandoffFigures(Response):
    total: int
    byTrigger: dict[str, int]
    byQueue: dict[str, int]
    byTopic: dict[str, int]


class ToolFigures(Response):
    used: dict[str, int]
    errors: dict[str, int]


class Satisfaction(Response):
    average: float | None
    responses: int
    responseRate: Rate
    distribution: dict[str, int]


class EstimatedCost(Response):
    amount: float
    perConversation: float | None
    basis: str


class Period(Response):
    model_config = ConfigDict(extra="allow", populate_by_name=True)
    from_: float = Field(alias="from")
    to: float


class Overview(Response):
    period: Period
    conversations: int
    turns: int
    containmentRate: Rate
    resolutionFirm: ResolutionFirm = Field(description="Counts a customer who came back against the agent, where the customer is known.")
    escalationRate: Rate
    approvalRate: Rate
    guardrailBlockRate: Rate
    toolErrorRate: Rate
    errorRate: Rate
    fallbackModelRate: Rate
    latencySeconds: Latency
    tokens: TokenUse
    handoffs: HandoffFigures
    tools: ToolFigures
    guardrails: dict[str, int]
    satisfaction: Satisfaction
    truncated: bool = Field(description="There were too many conversations to count them all.")
    estimatedCost: EstimatedCost | None = Field(default=None, description="Absent unless the server knows what its AI model costs.")


# ---- who is asking, and access keys ----
class Me(Response):
    name: str
    role: str
    roles: list[str]
    openMode: bool = Field(description="The server runs without access keys, so it cannot tell who is asking.")
    keyId: str | None
    permissions: list[str]
    serverVersion: str
    tenant: str
    agents: list[str] | None = Field(description="The only agents this key is for, if it is limited to some.")
    environments: list[str] | None


class AccessKey(Response):
    """Who may use NorthCX, and as what. The key itself is never in here."""
    id: str
    prefix: str
    name: str
    role: str
    createdBy: str
    createdAt: float
    expiresAt: float | None
    revokedAt: float | None
    revokedBy: str | None
    lastUsedAt: float | None
    active: bool
    agents: list[str] | None = Field(description="The only agents it is for, if it is limited to some.")
    environments: list[str] | None


class AccessKeyList(Response):
    roles: dict[str, list[str]]
    keys: list[AccessKey]


class EventTypes(Response):
    enabled: bool
    types: list[dict[str, Any]]


# ---- simulations and conversation review ----
SimulationMode = Literal["demo", "live", "scripted"]
ScenarioSource = Literal["file", "managed"]


class ScenarioSummary(Response):
    name: str
    agent: str
    required: bool
    description: str
    steps: int
    tags: list[str]
    judge: bool
    digest: str
    source: ScenarioSource
    editable: bool


class ScenarioList(Response):
    modes: list[SimulationMode]
    managedAvailable: bool
    scenarios: list[ScenarioSummary]


class ScenarioDetail(Response):
    name: str
    source: ScenarioSource
    editable: bool
    required: bool
    digest: str
    definition: dict[str, Any]
    yaml: str
    revision: int | None
    updatedBy: str | None
    updatedAt: float | None


class ScenarioCheck(Response):
    valid: bool
    problems: list[str]


class Gate(Response):
    agent: str
    agentDigest: str | None
    satisfied: bool
    required: int
    covered: int
    reasons: list[str]
    runIds: list[str]
    notApplicable: list[str] = Field(description="Scenarios about an action this version does not have. They are not needed for its release.")


class GateList(Response):
    gates: list[Gate]


class SimulationCounts(Response):
    total: int
    passed: int
    failed: int
    required_failed: int


class SimulationRun(Response):
    id: str
    createdAt: float
    mode: SimulationMode
    source: str
    passed: bool
    counts: SimulationCounts
    seconds: float
    meta: dict[str, Any]
    agentDigests: dict[str, str]


class SimulationFailure(Response):
    where: str
    check: str
    expected: Any
    actual: Any


class SimulationTrial(Response):
    passed: bool
    failures: list[SimulationFailure]
    trace_ids: list[str]
    judge: dict[str, Any] | None
    model_calls: int
    seconds: float


class SimulationResult(Response):
    name: str
    required: bool
    passed: bool
    trials: list[SimulationTrial] = Field(description="More than one when a real model runs a scenario that asks to be repeated.")
    pass_rate: float
    source: str
    notes: list[str]
    agent: str
    scenario_digest: str
    agent_digest: str | None


class SimulationRunDetail(SimulationRun):
    results: list[SimulationResult]
    notRun: list[str] = Field(description="Scenarios left out because they need the scripted model.")
    notApplicable: list[str] = Field(description="Scenarios left out because they are about an action the tested version does not have.")


class SimulationRunList(Response):
    runs: list[SimulationRun]


class ScenarioDraft(Response):
    yaml: str
    scenario: dict[str, Any]
    warnings: list[str]


class Saved(Response):
    saved: bool
    replaced: bool


# ---- routes that answer only when a service or a model is configured ----
class ScenarioSaved(Response):
    name: str
    revision: int
    digest: str
    required: bool


class ScenarioDeleted(Response):
    deleted: bool


class Qualification(Response):
    agent: str
    model: str
    agentDigest: str
    qualified: bool
    required: dict[str, int]
    other: dict[str, int]
    runId: str
    createdAt: float
    reasons: list[str]


class QualificationList(Response):
    qualifications: list[Qualification]


class StatusEvent(Response):
    id: int
    type: str | None
    sessionId: str | None
    createdAt: float
    data: dict[str, Any]
    delivered: bool


class EventFeed(Response):
    events: list[StatusEvent]


class EventTestResult(Response):
    type: str
    status: str


class HandoffAssist(Response):
    assist: dict[str, Any]


class AgentImprovement(Response):
    findings: dict[str, Any]
    proposal: dict[str, Any]
    tests: dict[str, Any]
    draftVersion: int | None
    note: str


class JourneyDraft(Response):
    journey: dict[str, Any]
    yaml: str
    warnings: list[str]
    note: str


class JourneyScenarios(Response):
    scenarios: list[dict[str, Any]]
    yaml: str
