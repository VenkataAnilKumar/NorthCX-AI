// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  answer,
  expectPosted,
  fetchMock,
  KEY,
  mockAgentServer,
  sent,
  SERVER,
} from '@/server/northcx/shared/testing';

import { AgentsApi } from './api';

const service = new AgentsApi(SERVER, KEY);

mockAgentServer();

describe('AgentsApi', () => {
  it('passes on only what the app shows of a release and a try', async () => {
    answer({ message: 'production needs a second person', status: 'pending' });
    expect(await service.releaseAgent('support', 2, 'production')).toEqual({ waiting: true });
    answer({ agentId: 'support', version: 2 });
    expect(await service.releaseAgent('support', 2, 'production')).toEqual({ waiting: false });

    answer({ events: ['a trace'], reply: 'Hi', status: 'completed', toolsCalled: [] });
    const spec = { id: 'support', instructions: 'Hi', tools: [] };
    expect(await service.tryAgent(spec, [], 'Hello')).toEqual({
      reply: 'Hi',
      status: 'completed',
      toolsCalled: [],
    });
  });

  it('gives nothing for an agent that is not live, and still fails when the server does', async () => {
    answer({ error: { message: "Unknown agent 'returns'" } }, 404);
    expect(await service.liveAgent('returns')).toBeNull();
    answer({ error: { message: 'down' } }, 503);
    await expect(service.liveAgent('returns')).rejects.toThrow('down');
  });

  it('makes a new agent from a template, never a version of one that exists', async () => {
    answer({ agent: 'returns', tests: { passed: true, ran: true }, version: 1 }, 201);
    const input = {
      id: 'returns',
      note: 'Made from “Returns”.',
      params: { company_name: 'Acme' },
      template: 'returns-and-refunds',
    };
    expect(await service.createAgent(input)).toEqual({ passed: true, version: 1 });
    expectPosted('/v1/templates/returns-and-refunds/install', {
      agentId: 'returns',
      mustBeNew: true,
      note: 'Made from “Returns”.',
      params: { company_name: 'Acme' },
    });

    answer({ agent: 'returns', tests: { ran: false, reason: 'busy' }, version: 1 }, 201);
    expect(await service.createAgent(input)).toEqual({ passed: null, version: 1 });
  });

  describe('releases that need a second person', () => {
    const REQUEST = {
      agent: 'support',
      createdAt: 1,
      decisionNote: null,
      environment: 'production',
      id: 'r1',
      kind: 'publish',
      requestedBy: 'key:k1',
      status: 'pending',
      version: 2,
    };
    const me = { agents: null, keyId: 'k1', name: 'Ana', openMode: false, permissions: [] };
    /** One answer for each address, whatever the order they are asked in. */
    const answers = (byPath: Record<string, unknown>) =>
      fetchMock.mockImplementation(async (url) =>
        Response.json(byPath[new URL(String(url)).pathname]),
      );
    const paths = () => fetchMock.mock.calls.map(([url]) => new URL(String(url)).pathname);

    it.each([
      ['the key that asked', me, 'key:k1', true],
      ['another key', { ...me, keyId: 'k2' }, 'key:k1', false],
      ['the person who asked, signed in', { ...me, name: 'sso: Ana' }, 'sso: Ana', true],
      ['someone else, signed in', { ...me, name: 'sso: Ben' }, 'sso: Ana', false],
    ])('knows whose request it is: %s', async (_, who, requestedBy, mine) => {
      answers({
        '/v1/me': who,
        '/v1/release-requests': {
          requests: [{ ...REQUEST, requestedBy }],
          required: ['production'],
        },
      });

      const { requests, secondPerson } = await service.releaseRequests('support');

      expect(requests).toMatchObject([{ id: 'r1', mine, version: 2 }]);
      expect(secondPerson).toEqual(['production']);
    });

    it('names who asked, for those who may see the keys', async () => {
      const list = { requests: [REQUEST], required: ['production'] };
      answers({
        '/v1/keys': { keys: [{ id: 'k1', name: 'Ana Ruiz' }] },
        '/v1/me': { ...me, permissions: ['keys:manage'] },
        '/v1/release-requests': list,
      });
      expect((await service.releaseRequests()).requests[0].requestedBy).toBe('Ana Ruiz');

      fetchMock.mockClear();
      answers({ '/v1/me': me, '/v1/release-requests': list });
      expect((await service.releaseRequests()).requests[0].requestedBy).toBeNull();
      expect(paths()).not.toContain('/v1/keys');
    });

    it('leaves out moves from staging, which have no version yet', async () => {
      answers({
        '/v1/me': me,
        '/v1/release-requests': {
          requests: [{ ...REQUEST, kind: 'promote', version: null }],
          required: [],
        },
      });

      expect(await service.releaseRequests()).toEqual({ requests: [], secondPerson: [] });
    });

    it('does not ask for the list with a key limited to some agents, which may not see it', async () => {
      answers({ '/v1/me': { ...me, agents: ['support'] } });

      expect(await service.releaseRequests('support')).toEqual({ requests: [], secondPerson: [] });
      expect(paths()).toEqual(['/v1/me']);
    });

    it('sends the decision with its reason', async () => {
      answer({});

      await service.decideRelease('r/1', 'reject', 'Wrong greeting');

      const { init, url } = sent();
      expect(url).toBe('http://northcx.test:8010/v1/release-requests/r%2F1/reject');
      expect(JSON.parse(init.body as string)).toEqual({ note: 'Wrong greeting' });
    });
  });
});
