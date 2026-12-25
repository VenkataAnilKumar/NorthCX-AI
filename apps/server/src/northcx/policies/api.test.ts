// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { fetchMock, KEY, mockAgentServer, SERVER } from '@/server/northcx/shared/testing';

import { PoliciesApi } from './api';

const service = new PoliciesApi(SERVER, KEY);

mockAgentServer();

const DRAFT = {
  appliesTo: [],
  cases: [],
  config: { max_chars: 400 },
  name: 'Short replies',
  policy: 'max_reply_length',
};

const sent = () => {
  const [url, init] = fetchMock.mock.calls[0];
  return [
    init?.method,
    String(url).replace(SERVER, ''),
    JSON.parse(String(init?.body)) as unknown,
  ] as const;
};

describe('PoliciesApi', () => {
  it('offers only the actions of customer agents that take a number', async () => {
    const tool = (name: string, audience: string, numericInputs: string[]) => ({
      audience,
      inputs: ['order_id', ...numericInputs],
      name,
      numericInputs,
    });
    fetchMock.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            tools: [
              tool('issue_refund', 'customer', ['amount']),
              tool('lookup_order', 'customer', []),
              tool('list_approvals', 'staff', ['limit']),
            ],
          }),
        ),
    );
    expect(await service.policyActions()).toEqual([{ inputs: ['amount'], name: 'issue_refund' }]);
  });

  it('adds a new policy with its name and kind', async () => {
    fetchMock.mockImplementation(async () => new Response('{"id":"p1"}'));
    expect(await service.savePolicy(DRAFT)).toEqual({ id: 'p1' });
    expect(sent()).toEqual(['POST', '/v1/org-policies', DRAFT]);
  });

  it('changes one that exists, also from some agents back to every agent', async () => {
    fetchMock.mockImplementation(async () => new Response('{"id":"p1"}'));
    await service.savePolicy({ ...DRAFT, id: 'p1' });
    expect(sent()).toEqual([
      'PUT',
      '/v1/org-policies/p1',
      { appliesTo: [], cases: [], config: { max_chars: 400 } },
    ]);
  });
});
