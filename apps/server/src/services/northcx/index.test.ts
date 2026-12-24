// @vitest-environment node
import { inspect } from 'node:util';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NorthCXError, northcxMcpUrl, NorthCXService } from './index';

const KEY = 'ncx_secret_key';
const fetchMock = vi.fn<typeof fetch>();
const service = new NorthCXService('http://northcx.test:8010', KEY);

const answer = (body: unknown, status = 200) =>
  fetchMock.mockImplementation(async () => new Response(JSON.stringify(body), { status }));
const sent = (index = 0) => {
  const [url, init] = fetchMock.mock.calls[index];
  return { init: init!, url: String(url) };
};
const failure = async (promise: Promise<unknown>) => {
  const error = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(NorthCXError);
  return error as NorthCXError;
};

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('NorthCXService requests', () => {
  it('reads with the key, no body and no redirects', async () => {
    answer({ approvals: [{ id: 'a' }] });

    await expect(service.approvals()).resolves.toEqual([{ customerRef: null, id: 'a' }]);

    const { init, url } = sent();
    expect(url).toBe('http://northcx.test:8010/v1/approvals');
    expect(init).toMatchObject({ body: undefined, method: 'GET', redirect: 'error' });
    expect(init.headers).toEqual({ Authorization: `Bearer ${KEY}` });
  });

  it('searches conversations with only the filters given', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
    answer({ conversations: [{ sessionId: 's1' }] });

    await expect(
      service.conversations({
        agentId: 'support',
        days: 7,
        handedOff: false,
        q: "it's late & lost",
      }),
    ).resolves.toEqual({ conversations: [{ sessionId: 's1' }], more: false });

    const url = new URL(sent().url);
    expect(url.pathname).toBe('/v1/conversations/search');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      agent: 'support',
      from: String(1_800_000_000 - 7 * 86_400),
      handedOff: 'false',
      limit: '200',
      q: "it's late & lost",
    });
  });

  it('says when NorthCX may hold more conversations than it returned', async () => {
    answer({ conversations: Array.from({ length: 200 }, (_, i) => ({ sessionId: `s${i}` })) });

    await expect(service.conversations({})).resolves.toMatchObject({ more: true });
  });

  it.each([
    [true, 'PUT'],
    [false, 'DELETE'],
  ])('tags a conversation (on: %s) with %s and no body', async (on, method) => {
    answer({ tags: [] });

    await service.tag('s/1', 'late', on);

    const { init, url } = sent();
    expect(url).toBe('http://northcx.test:8010/v1/sessions/s%2F1/tags/late');
    expect(init).toMatchObject({ body: undefined, method });
  });

  it('warns that a tag may have been saved when the connection drops', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    const error = await failure(service.tag('s1', 'late', true));

    expect(error.message).toContain('may still have gone through');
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
      '/v1/handoffs/h1/resolve',
      () => service.resolve('h1', 'Called them', false),
      { note: 'Called them', returnToAgent: false },
    ],
    ['/v1/quality/judge', () => service.opinion('s1'), { sessionId: 's1' }],
    [
      '/v1/quality/coaching',
      () => service.addCoachingNote({ about: 'Support agent', note: 'Well done', sessionId: 's1' }),
      { about: 'Support agent', note: 'Well done', sessionId: 's1' },
    ],
  ])('posts JSON to %s', async (path, run, body) => {
    answer({});

    await run();

    const { init, url } = sent();
    expect(url).toBe(`http://northcx.test:8010${path}`);
    expect(init).toMatchObject({ method: 'POST', redirect: 'error' });
    expect(init.headers).toEqual({
      'Authorization': `Bearer ${KEY}`,
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(init.body as string)).toEqual(body);
  });

  it('keeps an id inside its own path segment', async () => {
    answer({});

    await service.conversation('../agents?x=1#y');

    expect(sent().url).toBe(
      'http://northcx.test:8010/v1/sessions/..%2Fagents%3Fx%3D1%23y/transcript',
    );
  });

  it.each(['.', '..'])('refuses the id %s, which would name another route', async (id) => {
    expect((await failure(service.decide(id, true))).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('never passes on the identifier of a customer who is waiting', async () => {
    const approval = { customer_id: 'ana@shop.test', id: 'a1' };
    const handoff = { customerId: 'ana@shop.test', id: 'h1' };
    fetchMock.mockImplementation(async (url) => {
      const path = String(url);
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
    ];

    // The name NorthCX itself gives this customer, so that Inbox, Customers and the audit log agree.
    expect(results.map(({ customerRef }) => customerRef)).toEqual(
      Array.from({ length: 4 }).fill('cust_293e908238b6ff50'),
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

  it('adds ordinary conversations to the review queue as the scorecard says', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(2_000_000_000);
    fetchMock.mockImplementation(async (url) =>
      Response.json(
        String(url).includes('/rubric')
          ? { sample: 0.25 }
          : { queue: [{ review: null, sessionId: 's1' }] },
      ),
    );

    await expect(
      service.reviewQueue({ agentId: 'support', days: 7, reviewed: false }),
    ).resolves.toEqual({ items: [{ review: null, sessionId: 's1' }], more: false });

    const { pathname, searchParams } = new URL(sent(1).url);
    expect(pathname).toBe('/v1/reviews/queue');
    expect(Object.fromEntries(searchParams)).toEqual({
      agent: 'support',
      from: String(2_000_000 - 7 * 86_400),
      includeReviewed: 'false',
      limit: '200',
      sample: '0.25',
    });
  });

  it('looks for finished reviews among all conversations', async () => {
    const queue = Array.from({ length: 200 }, (_, i) => ({ review: i === 3 ? {} : null }));
    answer({ queue });

    const result = await service.reviewQueue({ days: 30, reviewed: true });

    expect(result).toEqual({ items: [{ review: {} }], more: true });
    expect(new URL(sent().url).searchParams.get('sample')).toBe('1');
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('never puts a customer in an address, where access logs would keep it', async () => {
    fetchMock.mockImplementation(async () => Response.json({}));
    const customer = { customerId: 'ana@shop.test' };

    await service.customer(customer);
    await service.findOrder('A-1042');
    await service.revealCustomer(customer, 'She asked for a copy');
    await service.addCustomerNote(customer, 'Call in the morning');
    await service.deleteCustomerNote(customer, 'n1');
    await service.removeCustomerFact(customer, 'f1', 'She asked');
    await service.exportCustomer(customer, 'She asked by email');
    await service.eraseCustomer(customer, 'She asked by email');

    const requests = fetchMock.mock.calls.map((_, i) => sent(i));
    expect(requests.map(({ url }) => new URL(url).pathname + new URL(url).search)).toEqual([
      '/v1/customers/lookup',
      '/v1/customers/find',
      '/v1/customers/reveal',
      '/v1/customers/notes',
      '/v1/customers/notes/n1/delete',
      '/v1/customers/facts/f1/remove',
      '/v1/privacy/export',
      '/v1/privacy/erase',
    ]);
    expect(requests.map(({ init }) => [init.method, JSON.parse(init.body as string)])).toEqual([
      ['POST', customer],
      ['POST', { orderNumber: 'A-1042' }],
      ['POST', { ...customer, reason: 'She asked for a copy' }],
      ['POST', { ...customer, note: 'Call in the morning' }],
      ['POST', customer],
      ['POST', { ...customer, reason: 'She asked' }],
      ['POST', { ...customer, reason: 'She asked by email' }],
      ['POST', { ...customer, reason: 'She asked by email' }],
    ]);
  });

  it('deletes one conversation, and no other route', async () => {
    fetchMock.mockImplementation(async () => Response.json({ removed: { messages: 2 } }));

    await service.eraseConversation('web/1');
    expect(new URL(sent().url).pathname).toBe('/v1/privacy/sessions/web%2F1');
    expect(sent().init.method).toBe('DELETE');
    await expect(service.eraseConversation('..')).rejects.toMatchObject({ status: 404 });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('warns that an action may have gone through, but not after a lookup', async () => {
    fetchMock.mockRejectedValue(new Error('refused'));

    const warning = /may still have gone through/;
    await expect(service.addCustomerNote({ sessionId: 's1' }, 'Hello')).rejects.toThrow(warning);
    await expect(service.customer({ sessionId: 's1' })).rejects.not.toThrow(warning);
  });

  it('lists documents with only the filters given, and says when there may be more', async () => {
    answer({ documents: [{ id: 'd1' }] });
    await expect(service.documents({ sourceId: 'help centre', stale: true })).resolves.toEqual({
      documents: [{ id: 'd1' }],
      more: false,
    });
    expect(sent().url).toBe(
      'http://northcx.test:8010/v1/knowledge/documents?limit=1000&source=help+centre&stale=true',
    );

    answer({ documents: Array.from({ length: 1000 }, (_, i) => ({ id: `d${i}` })) });
    await expect(service.documents({})).resolves.toMatchObject({ more: true });
    expect(sent(1).url).toBe('http://northcx.test:8010/v1/knowledge/documents?limit=1000');
  });

  it('keeps the slashes of a document id inside its path segment', async () => {
    answer({});

    await service.document('help', 'web:help.test/a/b');

    expect(sent().url).toBe(
      'http://northcx.test:8010/v1/knowledge/sources/help/documents/web%3Ahelp.test%2Fa%2Fb',
    );
  });

  it('says "no limit" when a source is changed, so NorthCX does not keep the old one', async () => {
    answer({ id: 'help' });

    await service.changeKnowledgeSource({ id: 'help', name: 'Help centre', staleAfterDays: null });

    const { init, url } = sent();
    expect(url).toBe('http://northcx.test:8010/v1/knowledge/sources/help');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).toEqual({ name: 'Help centre', staleAfterDays: null });
  });

  it('saves a document as reviewed now', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
    answer({ status: 'updated' });

    await service.saveDocument('help', 'refunds', { text: 'Five days', title: 'Refunds' });

    const { init } = sent();
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).toEqual({
      sourceUpdatedAt: 1_800_000_000,
      text: 'Five days',
      title: 'Refunds',
    });
  });

  it('sends a file as its own bytes, with its name in the address', async () => {
    answer({ status: 'created' });
    const file = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0xff, 0]);

    await service.importFile('help', 'Refunds & returns.pdf', file);

    const { init, url } = sent();
    expect(url).toBe(
      'http://northcx.test:8010/v1/knowledge/sources/help/import?filename=Refunds+%26+returns.pdf',
    );
    expect(init).toMatchObject({ body: file, method: 'POST' });
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/octet-stream' });
  });

  it('brings website readings and their repeats together', async () => {
    fetchMock.mockImplementation(async (url) =>
      Response.json(
        String(url).endsWith('/crawls')
          ? { crawls: [{ jobId: 'c1' }], enabled: true }
          : { enabled: true, schedules: [{ id: 's1' }] },
      ),
    );

    await expect(service.websites()).resolves.toEqual({
      crawls: [{ jobId: 'c1' }],
      enabled: true,
      schedules: [{ id: 's1' }],
    });
  });

  it('names the MCP address of the same server', () => {
    expect(northcxMcpUrl('http://northcx.test:8010/')).toBe('http://northcx.test:8010/v1/mcp');
  });
});

describe('NorthCXService errors', () => {
  it('carries the status and the message NorthCX gave', async () => {
    answer({ error: { code: 'conflict', message: 'Approval a1 already approved' } }, 409);

    expect(await failure(service.decide('a1', true))).toMatchObject({
      message: 'Approval a1 already approved',
      status: 409,
    });
  });

  it('says which status came back when the body has no message', async () => {
    fetchMock.mockResolvedValue(new Response('<h1>Bad gateway</h1>', { status: 502 }));

    expect(await failure(service.overview())).toMatchObject({
      message: 'NorthCX answered with status 502',
      status: 502,
    });
  });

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

  it('returns only what the app offers from what automations can use', async () => {
    const offered = {
      agents: ['support'],
      assistants: [],
      destinations: ['team'],
      events: [],
      reports: ['quality'],
    };
    answer({ ...offered, kinds: ['tool'], tools: [{ effect: 'write', name: 'issue_refund' }] });
    await expect(service.automationCatalog()).resolves.toEqual(offered);
  });

  it('never returns the secret that NorthCX sends with a saved automation', async () => {
    answer({ id: 'weekly', version: 1, webhookSecret: 'shh' });
    const definition = {
      id: 'weekly',
      name: 'Weekly',
      steps: [{ id: 'figures', kind: 'report', report: 'quality' }],
      trigger: { type: 'manual' as const },
    };
    await expect(service.saveAutomation(definition, true)).resolves.toEqual({
      id: 'weekly',
      version: 1,
    });
    await service.saveAutomation(definition, false);
    expect(fetchMock.mock.calls.map(([url, init]) => [init?.method, String(url)])).toEqual([
      ['POST', 'http://northcx.test:8010/v1/automations'],
      ['PUT', 'http://northcx.test:8010/v1/automations/weekly'],
    ]);
  });

  it('compares a period with as much time before it', async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 11, 23, 12), toFake: ['Date'] });
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ points: [] })));
    await service.analytics(7, 'support');
    vi.useRealTimers();

    const asked = fetchMock.mock.calls.map(([url]) => {
      const { pathname, searchParams } = new URL(String(url));
      const day = (name: string) => new Date(Number(searchParams.get(name)) * 1000).toISOString();
      expect(searchParams.get('agent')).toBe('support');
      return [pathname.split('/').at(-1), day('from').slice(0, 13), day('to').slice(0, 13)];
    });
    expect(asked).toEqual([
      ['overview', '2026-12-17T00', '2026-12-23T12'],
      ['overview', '2026-12-10T00', '2026-12-16T12'],
      ['timeseries', '2026-12-17T00', '2026-12-23T12'],
      ['gaps', '2026-12-17T00', '2026-12-23T12'],
    ]);
  });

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

  it('does not take a page that is not JSON for a success', async () => {
    fetchMock.mockResolvedValue(new Response('<html></html>'));

    expect((await failure(service.reply('h1', 'Hello'))).status).toBe(502);
  });

  it('reports a server it cannot reach, or a refused redirect, without the key', async () => {
    const cause = new TypeError('fetch failed');
    fetchMock.mockRejectedValue(cause);

    const error = await failure(service.approvals());

    expect(error).toMatchObject({ cause, status: 503 });
    expect(error.message).toContain('Could not reach NorthCX');
    expect(error.message).not.toContain('may still have gone through');
    expect(inspect(error, { depth: null })).not.toContain(KEY);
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

  it('reports an answer that breaks off half way', async () => {
    const body = new ReadableStream({
      start: (controller) => controller.error(new TypeError('terminated')),
    });
    fetchMock.mockResolvedValue(new Response(body));

    expect((await failure(service.reply('h1', 'Hello'))).status).toBe(503);
  });
});

describe('NorthCXService access keys', () => {
  it('marks the key of the person who asks', async () => {
    fetchMock.mockImplementation(async (url) =>
      Response.json(
        new URL(String(url)).pathname === '/v1/me'
          ? { keyId: 'k2', name: 'Ben' }
          : { keys: [{ id: 'k1' }, { id: 'k2' }], roles: {} },
      ),
    );

    await expect(service.accessKeys()).resolves.toEqual([
      { id: 'k1', mine: false },
      { id: 'k2', mine: true },
    ]);
  });

  it('hands over the secret of a new key, and only that', async () => {
    answer({ id: 'k3', key: 'ncx_k3_secret', name: 'Cy', prefix: 'ncx_k3', role: 'viewer' }, 201);

    await expect(
      service.createAccessKey({ expiresInDays: 30, name: 'Cy', role: 'viewer' }),
    ).resolves.toEqual({ id: 'k3', name: 'Cy', secret: 'ncx_k3_secret' });

    const { init, url } = sent();
    expect(url).toBe('http://northcx.test:8010/v1/keys');
    expect(JSON.parse(init.body as string)).toEqual({
      expiresInDays: 30,
      name: 'Cy',
      role: 'viewer',
    });
  });

  it('removes a key, and says why NorthCX refuses to', async () => {
    answer({ id: 'k1' });
    await expect(service.removeAccessKey('k/1')).resolves.toBeUndefined();
    expect(sent()).toMatchObject({
      init: { method: 'POST' },
      url: 'http://northcx.test:8010/v1/keys/k%2F1/revoke',
    });

    answer({ error: { message: 'This is the last active admin key' } }, 409);
    await expect(failure(service.removeAccessKey('k1'))).resolves.toMatchObject({
      message: 'This is the last active admin key',
      status: 409,
    });
  });
});

describe('NorthCXService audit log', () => {
  it('asks for one page, with only the filters given', async () => {
    answer({ entries: Array.from({ length: 50 }, (_, i) => ({ id: 90 - i })) });

    const page = await service.auditLog({ actor: 'Ana Ruiz', before: 91 });

    expect(page.more).toBe(true);
    expect(page.entries).toHaveLength(50);
    const url = new URL(sent().url);
    expect(url.pathname).toBe('/v1/audit');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      actor_name: 'Ana Ruiz',
      before: '91',
      limit: '50',
    });
  });

  it('knows the last page', async () => {
    answer({ entries: [{ id: 1 }] });

    await expect(service.auditLog({})).resolves.toEqual({ entries: [{ id: 1 }], more: false });
  });
});
