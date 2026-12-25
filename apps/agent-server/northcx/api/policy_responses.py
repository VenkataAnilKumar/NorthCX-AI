"""Response bodies of the routes for company policies. northcx/api/responses.py says what these models are for."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import Field

from northcx.api.responses import Response

PolicyStatus = Literal["draft", "proposed", "active", "rejected", "retired", "superseded"]


class PolicyCase(Response):
    """One example that shows what the policy lets through or stops."""
    on: Literal["tool", "reply"]
    input: Any = Field(description="The words of a reply, or for an action `{tool, input}`.")
    expected: Literal["allowed", "blocked"]


class PolicyCaseResult(Response):
    on: str | None
    input: Any
    expected: str | None
    got: Literal["allowed", "blocked"] | None = Field(description="Null when the example could not be read.")
    ok: bool
    reason: str | None


class PolicyProof(Response):
    passed: bool
    problems: list[str]
    results: list[PolicyCaseResult]
    ranAt: float


class Policy(Response):
    """One version of a policy."""
    id: str
    version: int
    name: str
    policy: str = Field(description="The kind of rule.")
    config: dict[str, Any]
    cases: list[PolicyCase]
    appliesTo: list[str] | None = Field(description="Null for every customer agent.")
    status: PolicyStatus
    locked: bool = Field(description="It is in force.")
    proof: PolicyProof
    createdBy: str
    proposedBy: str | None
    decidedBy: str | None
    decisionNote: str | None
    createdAt: float
    updatedAt: float


class PolicyVersion(Response):
    version: int
    status: PolicyStatus
    createdBy: str
    decidedBy: str | None


class PolicyWithVersions(Policy):
    """The newest version, with the one that is in force."""
    versions: list[PolicyVersion]
    inForce: Policy | None


class PolicyList(Response):
    policies: list[PolicyWithVersions]
