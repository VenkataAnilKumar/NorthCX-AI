"""Response bodies of the routes for customers, knowledge, automations, quality, figures and the audit log. northcx/api/responses.py says what these models are for.

A field with `default=None` whose type does not allow None is left out of the answer when there is nothing to say; it is never null."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import Field

from northcx.api.responses import AccessKey, ConversationReview, Period, Rate, Response


class Enabled(Response):
    enabled: bool


class Deleted(Response):
    deleted: bool


# ---- access keys and the audit log ----
class NewAccessKey(AccessKey):
    key: str = Field(description="The key to hand over. It cannot be shown a second time.")


class AuditEntry(Response):
    """One thing someone did, or tried to. It never holds what a customer said."""
    id: int
    at: float
    actor: str
    role: str
    keyId: str | None
    action: str
    target: str
    outcome: str
    detail: dict[str, Any]


class AuditPage(Response):
    entries: list[AuditEntry]


class AuditNames(Response):
    actors: list[str]
    actions: list[str]


class AuditCheck(Response):
    """Whether every entry is as it was written."""
    ok: bool
    checked: int = Field(default=None, description="Left out, like the rest, for an organization that shares this server: the log runs through every organization's entries.")
    brokenAt: int | None = None
    reason: str | None = None
    head: str | None = None


# ---- customers ----
class CustomerConversation(Response):
    """A conversation of one customer. Personal data in it is masked."""
    sessionId: str
    agentId: str
    channel: str | None
    startedAt: float
    endedAt: float
    turns: int
    lastStatus: str
    firstMessage: str
    handedOff: bool
    handoffReasons: list[str]
    rating: int | None
    review: str | None = Field(description="A colleague's verdict on the conversation, if there is one.")


class CustomerFact(Response):
    """Something agents remember about a customer and may use."""
    id: str
    text: str
    sourceSession: str | None
    createdAt: float
    updatedAt: float
    addedBy: str


class CustomerNoteEntry(Response):
    id: str
    note: str
    author: str
    createdAt: float


class CustomerSatisfaction(Response):
    rated: int
    average: float | None
    handedOff: int
    counts: str


class Customer(Response):
    ref: str = Field(description="A one-way code; the audit log uses it instead of the identifier.")
    id: str = Field(description="Masked where it holds personal data, such as an email address.")
    idMasked: bool
    sessions: int = Field(description="Every conversation, including those older than the timeline goes back.")
    windowDays: int
    timeline: list[CustomerConversation]
    truncated: bool = Field(description="The timeline leaves out older conversations within its window.")
    satisfaction: CustomerSatisfaction
    facts: list[CustomerFact]
    notes: list[CustomerNoteEntry]
    note: str


class OrderMatch(Response):
    """A conversation that mentions an order number."""
    sessionId: str
    customerRef: str | None = Field(description="`null` when nobody knows who the customer was.")
    agentId: str
    startedAt: float
    firstMessage: str


class OrderMatches(Response):
    matches: list[OrderMatch]
    windowDays: int
    truncated: bool = Field(description="There were more conversations than could be looked through.")
    note: str


class CustomerIdentifier(Response):
    ref: str
    id: str


class FactRemoved(Response):
    removed: bool


class CustomerExport(Response):
    """Everything held about one customer, unmasked."""
    customerId: str
    generatedAt: float
    facts: dict[str, str]
    memories: list[dict[str, Any]]
    customerNotes: list[CustomerNoteEntry]
    sessions: list[dict[str, Any]]


class CustomerErased(Response):
    """What was deleted with a customer."""
    sessions: int
    removed: dict[str, int]


# ---- knowledge ----
class KnowledgeSource(Response):
    id: str
    name: str
    staleAfterDays: float | None = Field(description="Documents nobody reviewed for this long are out of date. `null`: they never are.")
    createdAt: float = Field(default=None, description="Left out of the answer to creating one.")


class KnowledgeSourceList(Response):
    sources: list[KnowledgeSource]


class KnowledgeSourceDeleted(Response):
    deleted: bool
    documents: int


class KnowledgeDocument(Response):
    id: str
    sourceId: str
    externalId: str = Field(description="Unique within its source.")
    title: str
    url: str | None
    chunks: int = Field(description="How many passages agents can find in it.")
    sourceUpdatedAt: float | None = Field(description="When its content was last known to be right, if anyone said so.")
    ingestedAt: float
    stale: bool


class KnowledgeDocumentList(Response):
    documents: list[KnowledgeDocument]


class KnowledgeDocumentText(KnowledgeDocument):
    text: str
    textRebuilt: bool = Field(description="The text was put together from its passages, so its layout may differ from the original.")


class KnowledgeDocumentSaved(Response):
    status: Literal["created", "unchanged", "updated"]
    document: KnowledgeDocument


class KnowledgeFileImported(KnowledgeDocumentSaved):
    kind: str


class KnowledgePassage(Response):
    documentId: str
    sourceId: str
    title: str
    url: str | None
    section: str
    text: str
    score: float
    updatedAt: float
    stale: bool
    via: Literal["both", "keyword", "meaning"]


class KnowledgePassageList(Response):
    passages: list[KnowledgePassage]


class SearchIndex(Response):
    """Whether search also matches by meaning, or by words alone. Only `enabled` is sent when it does not."""
    enabled: bool
    model: str = Field(default=None)
    models: list[dict[str, Any]] = Field(default=None)
    indexed: int = Field(default=None)
    passages: int = Field(default=None)
    pending: int = Field(default=None, description="Passages still being prepared.")
    lastRun: float | None = None
    lastError: str | None = None


class Crawl(Response):
    """One reading of a website into a source."""
    jobId: str
    sourceId: str
    host: str
    state: str
    startedAt: float
    finishedAt: float | None
    fetched: int
    created: int
    updated: int
    unchanged: int
    skipped: dict[str, int] = Field(description="Reason → number of pages.")
    pruned: int
    errors: list[str]
    message: str | None


class CrawlList(Response):
    enabled: bool = Field(description="The operator has listed websites that may be read.")
    crawls: list[Crawl]


class CrawlSchedule(Response):
    id: str
    sourceId: str
    url: str
    maxPages: int
    maxDepth: int
    prune: bool
    everyHours: float
    nextRun: float
    lastRun: float | None
    lastJobId: str | None
    lastResult: str | None
    enabled: bool
    createdBy: str
    createdAt: float


class CrawlScheduleList(Response):
    enabled: bool
    schedules: list[CrawlSchedule]


# ---- automations ----
AutomationStatus = Literal["draft", "proposed", "published", "rejected", "retired", "superseded"]


class AutomationTrigger(Response):
    type: Literal["event", "manual", "schedule", "webhook"]
    event: str = Field(default=None)
    everyHours: float = Field(default=None)
    when: str = Field(default=None, description="A condition on what the trigger brings with it.")


class AutomationApprover(Response):
    role: str = Field(default=None)
    group: str = Field(default=None)


class AutomationWaiting(Response):
    step: int
    ask: str
    preview: str = Field(description="The start of the result the person is asked about.")
    until: float
    approver: AutomationApprover | None


class AutomationRunStep(Response):
    """What one step did. Steps of some kinds record more than is listed here."""
    id: str
    kind: str
    status: str
    startedAt: float
    endedAt: float = Field(default=None)
    output: str = Field(default=None)
    error: str = Field(default=None)
    ask: str = Field(default=None)
    decidedBy: str = Field(default=None)
    note: str = Field(default=None)
    took: str = Field(default=None, description="What a branch did: `continue`, `stop` or `skip 2`.")


class AutomationRun(Response):
    id: str
    automationId: str
    version: int
    trigger: Literal["event", "manual", "schedule", "webhook"]
    by: str = Field(description="Who started it: a person's name, or what triggered it.")
    status: Literal["failed", "rejected", "running", "stopped", "succeeded", "timed_out", "waiting"]
    startedAt: float
    endedAt: float | None
    steps: list[AutomationRunStep]
    outcome: str | None
    error: str | None
    waiting: AutomationWaiting | None = Field(description="Set while the run waits for a person to answer.")


class AutomationRunList(Response):
    runs: list[AutomationRun]


class Automation(Response):
    """One version of an automation."""
    id: str
    version: int
    name: str
    status: AutomationStatus
    trigger: AutomationTrigger
    steps: int
    createdBy: str
    proposedBy: str | None
    decidedBy: str | None
    decisionNote: str | None = Field(description="Why this version was approved or not.")
    updatedAt: float


class AutomationSaved(Automation):
    definition: dict[str, Any]
    webhookSecret: str = Field(default=None, description="Shown once, for a new automation that another system starts.")


class AutomationSecret(Response):
    webhookSecret: str = Field(description="Signs each call. Shown only here; the one before stops working at once.")


class AutomationSummary(Automation):
    """An automation, by its newest version. An earlier version may be the one that runs."""
    paused: bool
    nextRun: float | None
    lastRun: AutomationRun | None


class AutomationList(Response):
    enabled: bool = Field(description="Off: nothing starts, whatever each automation says.")
    automations: list[AutomationSummary]


class AutomationVersion(Response):
    version: int
    status: AutomationStatus
    createdBy: str
    decidedBy: str | None


class AutomationDetail(AutomationSummary):
    definition: dict[str, Any]
    yaml: str
    versions: list[AutomationVersion] = Field(description="Newest first.")


class AutomationPaused(Response):
    id: str
    paused: bool


class AutomationCatalog(Response):
    """What an automation can use on this server."""
    reports: list[str]
    events: list[str]
    destinations: list[str]
    assistants: list[str]
    agents: list[str]
    kinds: list[str]
    tools: list[dict[str, Any]]
    triggers: list[str]
    triggerInfo: list[dict[str, Any]]


# ---- quality ----
class ReviewItem(Response):
    """A conversation worth a person's look, and why."""
    sessionId: str
    agentId: str
    turns: int
    startedAt: float
    endedAt: float
    lastStatus: str
    firstMessage: str
    reasons: list[str]
    weight: int
    handedOff: bool
    rating: int | None
    review: ConversationReview | None


class ReviewQueue(Response):
    queue: list[ReviewItem]


class ReviewQuality(Response):
    period: Period
    reviewed: int
    correctRate: Rate
    escalationCorrectness: Rate
    unneededEscalationRate: Rate
    failuresByKind: dict[str, int]
    note: str


class RubricRule(Response):
    """One rule of the scorecard, checked against what was recorded."""
    id: str
    label: str
    weight: int
    check: str
    n: int = Field(default=None, description="The rating or number of messages, for the checks that need one.")
    phrases: list[str] = Field(default=None)


class RubricChecks(Response):
    kinds: list[str]


class Rubric(Response):
    criteria: list[RubricRule]
    passMark: float
    sample: float = Field(description="Share of other conversations also sent for review, 0 to 1.")
    version: int
    isDefault: bool
    checks: RubricChecks = Field(default=None)


class RubricReset(Response):
    reset: bool


class ScoredRule(Response):
    id: str
    label: str
    weight: int
    result: Literal["fail", "na", "pass"]
    reason: str | None


class ScoredConversation(Response):
    sessionId: str
    agentId: str
    score: float
    criteria: list[ScoredRule]
    turns: int
    startedAt: float


class AgentScore(Response):
    agent: str
    scored: int
    average: float


class RuleScore(Response):
    id: str
    label: str
    passed: int
    failed: int


class Scorecards(Response):
    days: int
    rubricVersion: int
    passMark: float
    conversations: int
    scored: int
    averageScore: float | None
    passRate: Rate
    byAgent: list[AgentScore]
    byCheck: list[RuleScore]
    lowest: list[ScoredConversation]
    sampleToReview: list[str]
    truncated: bool = Field(description="There were more conversations than are scored at once.")
    note: str


class Disagreement(Response):
    sessionId: str
    score: float
    verdict: str


class ModelCalibration(Response):
    judged: int
    compared: int
    agreement: Rate
    disagreements: list[Disagreement]
    note: str


class Calibration(Response):
    """How far the automatic score agrees with people's reviews."""
    rubricVersion: int
    passMark: float
    compared: int
    agreement: Rate
    scoreSaidGoodReviewerSaidWrong: int
    scoreSaidBadReviewerSaidCorrect: int
    disagreements: list[Disagreement]
    note: str
    model: ModelCalibration = Field(description="The same for opinions asked of the AI model.")


class ModelOpinion(Response):
    """What the AI model thinks of a conversation."""
    sessionId: str
    verdict: Literal["good", "poor"]
    reason: str
    rubricVersion: int
    judgedBy: str
    createdAt: float
    by: str


class CoachingEntry(Response):
    id: str
    sessionId: str
    about: str = Field(description="The person or agent the note is for.")
    note: str
    author: str
    createdAt: float


class CoachingList(Response):
    notes: list[CoachingEntry]


# ---- figures ----
class DayFigures(Response):
    start: float = Field(description="The start of the hour or day in UTC, in seconds since 1970.")
    turns: int
    conversations: int
    escalated: int
    guardrailBlocks: int
    errors: int
    tokens: int
    p95Latency: float | None


class FigureSeries(Response):
    bucket: str
    points: list[DayFigures]


class UnansweredSearch(Response):
    query: str
    count: int


class MessageBeforeHandoff(Response):
    message: str
    count: int


class KnowledgeGaps(Response):
    """What customers asked for in vain. Personal data in it is masked."""
    unansweredSearches: list[UnansweredSearch]
    messagesBeforeHandoff: list[MessageBeforeHandoff]
