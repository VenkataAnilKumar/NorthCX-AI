import type {
  AgentServer,
  NorthCXAgent,
  NorthCXTest,
  NorthCXTestDefinition,
  NorthCXTestDraft,
  NorthCXTestRequest,
  NorthCXTests,
} from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

/** NorthCX answers once every test has run. Node gives up on any answer after 300 seconds. */
const TEST_RUN_TIMEOUT_MS = 290_000;

/** How many of the newest runs are searched for each test's latest result. */
const RECENT_RUNS = 10;

const testPath = (name: string) => `/v1/simulations/scenarios/${encodeURIComponent(name)}`;

/** What the agent server offers the simulations tab. */
export class SimulationsApi extends NorthCXClient {
  tests = async (): Promise<NorthCXTests> => {
    const [{ managedAvailable, modes, scenarios }, agents, runs] = await Promise.all([
      this.request<AgentServer.ScenarioList>('/v1/simulations/scenarios'),
      this.agents(),
      this.testRuns(RECENT_RUNS).then((recent) =>
        Promise.all(recent.map(({ id }) => this.testRun(id))),
      ),
    ]);
    const live = new Map(agents.map(({ digest, id }) => [id, digest]));

    return {
      canSave: managedAvailable,
      checks: await Promise.all(agents.map((agent) => this.releaseCheck(agent))),
      modes,
      tests: scenarios.map(({ agent, description, digest, name, required }) => {
        const results = runs.flatMap(({ createdAt, id, mode, results }) =>
          results
            .filter((result) => result.name === name)
            .map(({ agent_digest, passed, scenario_digest }) => ({
              at: createdAt,
              mode,
              passed,
              runId: id,
              upToDate: scenario_digest === digest && agent_digest === live.get(agent),
            })),
        );
        // A newer run may have been for a version that is not live.
        const latest = results.find(({ upToDate }) => upToDate) ?? results[0];
        return { agent, description, latest, name, required };
      }),
    };
  };

  private releaseCheck = async ({ id, version }: NorthCXAgent) => {
    const query = new URLSearchParams({ agent: id });
    if (version !== null) query.set('version', String(version));
    const { gates } = await this.request<AgentServer.GateList>(`/v1/simulations/gate?${query}`);
    const { agent, covered, reasons, required, satisfied } = gates[0];
    return { agent, covered, reasons, required, satisfied };
  };

  test = (name: string) => this.request<NorthCXTest>(testPath(name));

  createTest = (scenario: NorthCXTestDefinition) =>
    this.request<AgentServer.ScenarioSaved>('/v1/simulations/scenarios', {
      scenario,
    } satisfies AgentServer.ScenarioBody);

  updateTest = (scenario: NorthCXTestDefinition) =>
    this.request<AgentServer.ScenarioSaved>(
      testPath(scenario.name),
      { scenario } satisfies AgentServer.ScenarioBody,
      { method: 'PUT' },
    );

  deleteTest = (name: string) =>
    this.request<AgentServer.ScenarioDeleted>(testPath(name), undefined, { method: 'DELETE' });

  /** NorthCX masks personal data in the draft, and records in the audit log that it was made. */
  draftTest = (sessionId: string) =>
    this.request<NorthCXTestDraft>(`/v1/sessions/${encodeURIComponent(sessionId)}/scenario-draft`);

  testRuns = async (limit = 50) =>
    (await this.request<AgentServer.SimulationRunList>(`/v1/simulations/runs?limit=${limit}`)).runs;

  testRun = (id: string) =>
    this.request<AgentServer.SimulationRunDetail>(`/v1/simulations/runs/${encodeURIComponent(id)}`);

  /**
   * Runs every test, or those whose name contains `only`, on the given version of an agent or else the
   * live one. Grading by an AI needs a real model; NorthCX notes where it was left out, and does not
   * count that test toward a release.
   */
  runTests = async ({ agent, mode, only, version }: NorthCXTestRequest) => {
    const number = version ?? (await this.agents()).find(({ id }) => id === agent)?.version;
    return this.request<AgentServer.SimulationRun>(
      '/v1/simulations/runs',
      // Without a version, NorthCX uses the server's own file, for the tests of every agent.
      {
        mode,
        only,
        skipJudge: mode !== 'live',
        ...(number && { agent, version: number }),
      } satisfies AgentServer.SimRunBody,
      { timeout: TEST_RUN_TIMEOUT_MS },
    );
  };
}
