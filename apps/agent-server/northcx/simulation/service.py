"""Runs the scenario suite on request and records the result. One run at a time per process."""
from __future__ import annotations

import asyncio
from typing import Any, Callable

from ..agent import Agent
from ..spec import AgentSpec
from ..types import LLM
from .gate import GateStatus, evaluate_gate
from .runner import AgentFactory, SimConfig, SimulationRunner
from .managed import ScenarioRepo, as_scenario
from .scenario import Scenario, ScenarioError
from .store import SimRun, SimRunRepo, run_from_suite


class Busy(RuntimeError):
    pass


class SimulationService:
    def __init__(self, scenarios: list[Scenario], agent_factory: AgentFactory, runs: SimRunRepo,
                 agent_digests: dict[str, str], live_llm: LLM | None = None, judge_llm: LLM | None = None,
                 spec_builder: Callable[[AgentSpec, LLM], Agent] | None = None, managed: ScenarioRepo | None = None,
                 lacks: Callable[[AgentSpec, set[str]], bool] | None = None):
        self.scenarios, self.agent_factory, self.runs = scenarios, agent_factory, runs
        self.managed = managed
        self.lacks = lacks  # whether an agent was not given one of these actions
        self.spec_builder = spec_builder
        self.agent_digests, self.live_llm, self.judge_llm = agent_digests, live_llm, judge_llm
        self._lock = asyncio.Lock()

    async def all_scenarios(self) -> list[Scenario]:
        """The scenario files plus those saved in the database. A saved scenario that no longer loads, or whose name a file also uses, is left out."""
        out = list(self.scenarios)
        if self.managed is not None:
            taken = {s.name for s in out}
            for m in await self.managed.list():
                try:
                    sc = as_scenario(m)
                except ScenarioError:
                    continue
                if sc.name not in taken:
                    out.append(sc)
        return out

    async def for_version(self, spec: AgentSpec) -> tuple[list[Scenario], list[str]]:
        """The scenarios of this agent that this exact version can be judged by, and the names of those about an action it does not have."""
        mine = [s for s in await self.all_scenarios() if s.agent == spec.id]
        other = {s.name for s in mine if self.lacks is not None and self.lacks(spec, s.actions())}
        return [s for s in mine if s.name not in other], sorted(other)

    @property
    def modes(self) -> list[str]:
        return ["scripted", "demo"] + (["live"] if self.live_llm else [])

    async def run(self, mode: str = "scripted", only: str | None = None, skip_judge: bool = False, source: str = "api",
                  meta: dict[str, Any] | None = None, spec: AgentSpec | None = None, tag: str | None = None) -> SimRun:
        """Run scenarios. With `spec`, only that agent's scenarios run, against that exact spec (a version to be released)."""
        if mode not in self.modes:
            raise ValueError(f"mode '{mode}' is not available (have: {', '.join(self.modes)})")
        def wanted(name: str) -> bool:
            return not only or only in name

        scenarios, other = (await self.all_scenarios(), []) if spec is None else await self.for_version(spec)
        chosen = [s for s in scenarios if wanted(s.name) and (not tag or tag in s.tags)]
        if not chosen:
            raise ValueError(f"no scenario name contains {only!r}" if only else f"no scenarios are tagged {tag!r}" if tag else "no scenarios for this agent")
        factory, digests = self.agent_factory, self.agent_digests
        if spec is not None:
            if self.spec_builder is None:
                raise ValueError("running a specific version is not configured")
            build = self.spec_builder
            factory = lambda agent_id, llm: build(spec, llm)  # noqa: E731
            digests = {spec.id: spec.digest()}
            meta = {**(meta or {}), "agent": spec.id, **({"not_applicable": left} if (left := [n for n in other if wanted(n)]) else {})}
        if self._lock.locked():
            raise Busy("a simulation run is already in progress")
        async with self._lock:
            cfg = SimConfig(mode, self.live_llm, self.judge_llm, skip_judge)
            suite = await SimulationRunner(factory, cfg, digests).run_suite(chosen)
            return await self.runs.add(run_from_suite(suite, source, meta))

    async def gate(self, agent_id: str) -> GateStatus:
        return await self.gate_for(agent_id, self.agent_digests.get(agent_id))

    async def gate_for(self, agent_id: str, digest: str | None, spec: dict[str, Any] | None = None) -> GateStatus:
        """With the version's own definition, scenarios about an action it does not have are left out and named."""
        scenarios, other = (await self.all_scenarios(), []) if spec is None else await self.for_version(AgentSpec.model_validate(spec))
        status = evaluate_gate(agent_id, digest, scenarios, await self.runs.list(100))
        status.not_applicable = other
        return status
