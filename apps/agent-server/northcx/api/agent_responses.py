"""Response bodies of the routes for agents, versions, releases and rollouts. northcx/api/responses.py says what these models are for."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import ConfigDict, Field

from northcx.api.responses import Response


class AgentTool(Response):
    name: str
    description: str
    approval: bool = Field(description="The action has its own rule that can hold a use of it for a person.")
    effect: Literal["read", "write"]


class AgentSummary(Response):
    id: str
    audience: Literal["customer", "staff"] = Field(description="A staff assistant works for the team and never answers customers.")
    shadow: bool = Field(description="It writes drafts: a person sends every reply and approves every action that changes something.")
    version: int | None
    digest: str | None = Field(description="Names the exact definition.")
    instructions: str
    model: str | None
    maxSteps: int
    tools: list[AgentTool]
    guardrails: list[str]
    inputGuardrails: list[str]
    outputGuardrails: list[str]
    forcedTopics: list[str]


class AgentList(Response):
    agents: list[AgentSummary]


class AgentDraft(Response):
    """An agent that has versions, but none that is live."""
    id: str
    audience: Literal["customer", "staff"]
    version: int = Field(description="Its newest version.")
    author: str
    createdAt: float


class AgentDraftList(Response):
    drafts: list[AgentDraft]


class TemplateParameter(Response):
    name: str
    description: str
    default: str | None
    required: bool


class AgentTemplate(Response):
    """A ready-made agent, to fill in and save as a first version."""
    id: str
    title: str
    description: str
    intent: str
    parameters: list[TemplateParameter]
    requiresTools: list[str]
    scenarios: int = Field(description="How many tests come with it.")
    audience: Literal["customer", "staff"]
    category: str
    channels: list[str]
    version: str
    notes: str
    sees: list[str]
    does: list[str]
    provenance: dict[str, Any]
    needs: dict[str, Any]


class TemplateList(Response):
    templates: list[AgentTemplate]


class TemplateTests(Response):
    ran: bool
    runId: str | None = None
    passed: bool | None = None
    counts: dict[str, int] | None = None
    reason: str | None = Field(default=None, description="Why they did not run.")


class TemplateInstalled(Response):
    agent: str
    version: int
    live: bool
    requirements: dict[str, Any]
    scenariosSaved: list[str]
    tests: TemplateTests
    install: dict[str, Any]


class Version(Response):
    id: str
    agentId: str
    number: int
    digest: str
    author: str
    note: str | None
    createdAt: float
    live: bool
    everReleased: bool = Field(description="It has been live before.")


class VersionList(Response):
    versions: list[Version]


class VersionDetail(Version):
    spec: dict[str, Any]
    specYaml: str


class VersionPreview(Response):
    valid: bool
    problems: list[str]
    digest: str | None = None
    unchangedSinceLatest: bool | None = None
    diffFromLive: dict[str, Any] | None = None
    summary: list[str] = []  # what the agent will do, in plain sentences


class VersionDiff(Response):
    model_config = ConfigDict(extra="allow", populate_by_name=True)
    from_: int = Field(alias="from")  # `from` is a Python keyword
    to: int
    identical: bool


class ChecklistItem(Response):
    key: str
    title: str
    status: Literal["fail", "info", "pass", "warn"]
    detail: str


class Checklist(Response):
    agent: str
    version: int
    environment: str
    ready: bool
    checks: list[ChecklistItem]
    changes: dict[str, Any]
    liveVersion: int | None


class Release(Response):
    id: str
    agentId: str
    environment: str
    action: str
    version: int | None
    versionId: str | None
    previousVersion: int | None
    by: str
    note: str | None
    gate: dict[str, Any]
    createdAt: float
    toBaseline: bool


class ReleaseRequest(Response):
    """A release that one person asked for and a second person decides on."""
    id: str
    agent: str
    kind: Literal["publish", "promote"] = Field(description="`publish` releases a version by its number, `promote` whatever the environment before holds.")
    environment: str
    version: int | None
    requestedBy: str
    note: str | None
    status: Literal["pending", "approved", "rejected", "cancelled", "failed"]
    decidedBy: str | None
    decisionNote: str | None = Field(description="Why it was turned down, or why it could not be released once approved.")
    createdAt: float
    decidedAt: float | None


class ReleaseHeld(ReleaseRequest):
    """The answer to a release that needs a second person: nothing is released yet."""
    message: str


class ReleaseApproved(ReleaseRequest):
    release: Release


class ReleaseRequestList(Response):
    required: list[str] = Field(description="Environments where a second person has to approve a release.")
    requests: list[ReleaseRequest]


class ReleaseList(Response):
    releases: list[Release]


class Environments(Response):
    agentId: str
    strictPromotion: bool
    environments: dict[str, dict[str, Any]]


class LiveAgent(Response):
    agentId: str
    environment: str
    servedFrom: str
    source: str
    baseline: bool = Field(description="The server has its own file for this agent, which is used when no version is live.")
    version: int | None
    digest: str | None
    release: Release | None = Field(description="Null while the server's own file is used and nothing was ever released.")
    spec: dict[str, Any]
    specYaml: str


class CatalogTool(Response):
    """Something an agent can be allowed to do."""
    name: str
    description: str
    effect: Literal["read", "write"]
    source: str
    audience: Literal["customer", "staff"]
    connection: str | None
    fingerprint: str
    approval: bool = Field(description="The action has its own rule that can hold a use of it for a person.")
    inputs: list[str]
    numericInputs: list[str] = Field(description="The inputs that are a number, so that a company policy can limit them.")


class Catalog(Response):
    tools: list[CatalogTool]
    guardrails: list[dict[str, Any]]
    inputGuardrails: list[dict[str, Any]]
    outputGuardrails: list[dict[str, Any]]
    skills: list[dict[str, Any]]
    flexibility: list[str]


class TryAnswer(Response):
    agent: str
    sandbox: bool
    message: str
    reply: str
    status: str
    toolsCalled: list[str]
    events: list[dict[str, Any]]
    testYaml: str | None
    testWarnings: list[str]
    note: str


class Rollout(Response):
    id: str
    agentId: str
    environment: str
    candidateVersion: int
    controlVersion: int | None
    percent: int
    state: str
    startedBy: str
    startedAt: float
    endedBy: str | None
    endedAt: float | None
    note: str | None


class RolloutList(Response):
    rollouts: list[Rollout]


class RolloutComparison(Response):
    rollout: Rollout
    arms: dict[str, dict[str, Any]]
    enoughData: bool
    note: str
    versions: dict[str, int | None]
