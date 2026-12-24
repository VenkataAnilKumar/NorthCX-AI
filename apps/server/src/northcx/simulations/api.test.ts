// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  answer,
  fetchMock,
  KEY,
  mockAgentServer,
  sent,
  SERVER,
} from '@/server/northcx/shared/testing';

import { SimulationsApi } from './api';

const service = new SimulationsApi(SERVER, KEY);

mockAgentServer();

describe('SimulationsApi', () => {
  it('judges tests by the live version of the agent', async () => {
    const result = (name: string, passed: boolean, digest: string, agent = 'live') => ({
      agent_digest: agent,
      name,
      passed,
      scenario_digest: digest,
    });
    const gate = { agent: 'support', covered: 1, reasons: [], required: 2, satisfied: false };
    const routes: Record<string, unknown> = {
      '/v1/agents': { agents: [{ digest: 'live', id: 'support', version: 3 }] },
      '/v1/simulations/gate?agent=support&version=3': { gates: [{ ...gate, agentDigest: 'live' }] },
      '/v1/simulations/runs?limit=10': { runs: [{ id: 'new' }, { id: 'old' }] },
      '/v1/simulations/runs/new': {
        createdAt: 20,
        id: 'new',
        mode: 'scripted',
        results: [result('same', false, 'a'), result('draft-run-since', false, 'e', 'draft')],
      },
      '/v1/simulations/runs/old': {
        createdAt: 10,
        id: 'old',
        mode: 'demo',
        results: [
          result('same', true, 'a'),
          result('edited', true, 'before'),
          result('agent-changed', true, 'c', 'earlier'),
          result('draft-run-since', true, 'e'),
        ],
      },
      '/v1/simulations/scenarios': {
        managedAvailable: true,
        modes: ['scripted', 'demo'],
        scenarios: [
          ['same', 'a'],
          ['edited', 'after'],
          ['agent-changed', 'c'],
          ['draft-run-since', 'e'],
          ['never-run', 'd'],
        ].map(([name, digest]) => ({
          agent: 'support',
          description: '',
          digest,
          name,
          required: true,
        })),
      },
    };
    fetchMock.mockImplementation(async (url) => {
      const { pathname, search } = new URL(String(url));
      return new Response(JSON.stringify(routes[pathname + search]));
    });

    const { checks, tests } = await service.tests();

    expect(checks).toEqual([gate]);
    expect(
      tests.map(({ latest }) => latest && [latest.runId, latest.passed, latest.upToDate]),
    ).toEqual([
      ['new', false, true],
      ['old', true, false],
      ['old', true, false],
      ['old', true, true],
      undefined,
    ]);
  });

  it('runs tests on the version asked for, or else the live one', async () => {
    const version = (number: number | null) =>
      answer({ agents: [{ digest: 'd', id: 'support', version: number }] });
    const body = (index: number) => JSON.parse(String(sent(index).init.body));

    version(3);
    await service.runTests({ agent: 'support', mode: 'scripted', only: 'late-order' });
    expect(body(1)).toEqual({
      agent: 'support',
      mode: 'scripted',
      only: 'late-order',
      skipJudge: true,
      version: 3,
    });

    fetchMock.mockClear();
    await service.runTests({ agent: 'support', mode: 'live', version: 4 });
    expect(body(0)).toEqual({ agent: 'support', mode: 'live', skipJudge: false, version: 4 });

    fetchMock.mockClear();
    version(null);
    await service.runTests({ agent: 'support', mode: 'live' });
    expect(body(1)).toEqual({ mode: 'live', skipJudge: false });
  });
});
