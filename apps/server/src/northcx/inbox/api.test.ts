// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import {
  answer,
  expectPosted,
  failure,
  fetchMock,
  KEY,
  mockAgentServer,
  sent,
  SERVER,
} from '@/server/northcx/shared/testing';

import { InboxApi } from './api';

const service = new InboxApi(SERVER, KEY);

mockAgentServer();

describe('InboxApi', () => {
  it('reads with the key, no body and no redirects', async () => {
    answer({ approvals: [{ id: 'a' }] });

    await expect(service.approvals()).resolves.toEqual([{ customerRef: null, id: 'a' }]);

    const { init, url } = sent();
    expect(url).toBe('http://northcx.test:8010/v1/approvals');
    expect(init).toMatchObject({ body: undefined, method: 'GET', redirect: 'error' });
    expect(init.headers).toEqual({ Authorization: `Bearer ${KEY}` });
  });

  it.each([
    [
      '/v1/approvals/a1/decision',
      () => service.decide('a1', false, 'Too late'),
      { approved: false, note: 'Too late' },
    ],
    [
      '/v1/approvals/a1/settle',
      () => service.settle('a1', false, 'No refund on the order'),
      { happened: false, note: 'No refund on the order' },
    ],
    ['/v1/handoffs/h1/reply', () => service.reply('h1', 'Hello'), { text: 'Hello' }],
    [
      '/v1/shadow/drafts/d1/decision',
      () => service.decideDraft('d1', { action: 'edit', reasons: ['tone'], text: 'Hello Ana' }),
      { action: 'edit', reasons: ['tone'], text: 'Hello Ana' },
    ],
    [
      '/v1/handoffs/h1/resolve',
      () => service.resolve('h1', 'Called them', false),
      { note: 'Called them', returnToAgent: false },
    ],
  ])('posts JSON to %s', async (path, run, body) => {
    answer({});

    await run();

    expectPosted(path, body);
  });

  it.each(['.', '..'])('refuses the id %s, which would name another route', async (id) => {
    expect((await failure(service.decide(id, true))).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('never passes on the identifier of a customer who is waiting', async () => {
    const approval = { customer_id: 'ana@shop.test', id: 'a1' };
    const handoff = { customerId: 'ana@shop.test', id: 'h1' };
    const draft = { customerId: 'ana@shop.test', id: 'd1' };
    fetchMock.mockImplementation(async (url) => {
      const path = String(url);
      if (path.includes('/v1/shadow/drafts?')) return Response.json({ drafts: [draft] });
      if (path.includes('/v1/shadow/drafts/')) return Response.json(draft);
      if (path.endsWith('/approvals')) return Response.json({ approvals: [approval] });
      if (path.endsWith('/decision')) return Response.json(approval);
      if (path.endsWith('/resolve')) return Response.json(handoff);
      return Response.json({ handoffs: [handoff] });
    });

    const results = [
      ...(await service.approvals()),
      ...(await service.handoffs()),
      await service.decide('a1', true),
      await service.resolve('h1', 'Called them', false),
      ...(await service.drafts()),
      await service.decideDraft('d1', { action: 'send' }),
    ];

    // The name NorthCX itself gives this customer, so that Inbox, Customers and the audit log agree.
    expect(results.map(({ customerRef }) => customerRef)).toEqual(
      Array.from({ length: 6 }).fill('cust_293e908238b6ff50'),
    );
    expect(JSON.stringify(results)).not.toContain('ana@');
  });

  it('keeps old open hand-offs that the newest page leaves out, each once', async () => {
    fetchMock.mockImplementation(async (url) => {
      const handoffs = String(url).includes('state=open')
        ? [
            { id: 'old', state: 'open' },
            { id: 'both', state: 'open' },
          ]
        : [
            { id: 'both', state: 'open' },
            { id: 'done', state: 'resolved' },
          ];
      return Response.json({ handoffs });
    });

    expect((await service.handoffs()).map(({ id }) => id)).toEqual(['old', 'both', 'done']);
  });

  it('lists every reply that waits and the newest others, as they are now', async () => {
    fetchMock.mockImplementation(async (url) => {
      const drafts = String(url).includes('state=pending')
        ? [
            { id: 'old', state: 'pending' },
            { id: 'both', state: 'pending' },
          ]
        : [
            { id: 'both', state: 'sent' },
            { id: 'done', state: 'rejected' },
          ];
      return Response.json({ drafts });
    });

    expect((await service.drafts()).map(({ id, state }) => [id, state])).toEqual([
      ['old', 'pending'],
      ['both', 'sent'],
      ['done', 'rejected'],
    ]);
  });

  it('carries the status and the message NorthCX gave', async () => {
    answer({ error: { code: 'conflict', message: 'Approval a1 already approved' } }, 409);

    expect(await failure(service.decide('a1', true))).toMatchObject({
      message: 'Approval a1 already approved',
      status: 409,
    });
  });

  it('says how long it waited, and that an action may have gone through', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    fetchMock.mockRejectedValue(new DOMException('timed out', 'TimeoutError'));

    expect((await failure(service.approvals())).message).toBe(
      'NorthCX did not answer within 30 seconds.',
    );
    const decision = await failure(service.decide('a1', true));

    expect(decision.status).toBe(503);
    expect(decision.message).toContain('within 120 seconds');
    expect(decision.message).toContain('may still have gone through');
    expect(timeout.mock.calls).toEqual([[30_000], [120_000]]);
    expect(sent().init.signal).toBe(timeout.mock.results[0].value);
  });
});
