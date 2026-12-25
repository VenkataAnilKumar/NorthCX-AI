// @vitest-environment node
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getTestDB } from '@/database/core/getTestDB';
import { ConnectorModel } from '@/database/models/connector';
import { userConnectors, users } from '@/database/schemas';
import { KeyVaultsGateKeeper } from '@/server/modules/KeyVaultsEncrypt';

import { agentsRoutes } from './agents/routes';
import { alertsRoutes } from './alerts/routes';
import { analyticsRoutes } from './analytics/routes';
import { auditLogRoutes } from './audit-log/routes';
import { automationsRoutes } from './automations/routes';
import { channelRoutes, shopRoutes, systemRoutes } from './connections/routes';
import { conversationsRoutes } from './conversations/routes';
import { costsRoutes } from './costs/routes';
import { customersRoutes } from './customers/routes';
import { inboxRoutes } from './inbox/routes';
import { northcxRouter } from './index';
import { knowledgeRoutes } from './knowledge/routes';
import { peopleRoutes } from './people/routes';
import { policiesRoutes } from './policies/routes';
import { qualityRoutes } from './quality/routes';
import { connectionRoutes } from './shared/connection';
import { simulationsRoutes } from './simulations/routes';

vi.mock('@/libs/trpc/lambda/middleware', () => ({
  serverDatabase: async (opts: any) => opts.next({ ctx: opts.ctx }),
}));

const API = 'http://northcx.test:8010';
const MCP = `${API}/v1/mcp`;
const ANA = 'ncx_ana_key';
const BEN = 'ncx_ben_key';

const AUTOMATION = {
  id: 'weekly',
  name: 'Weekly',
  steps: [{ id: 'figures', kind: 'report' }],
  trigger: { type: 'manual' as const },
};
const POLICY = { cases: [], config: { max_chars: 400 }, policy: 'max_reply_length' };
const WEBSITE = { includePaths: [], maxPages: 50, prune: false, url: 'https://help.test/' };

const db = await getTestDB();
const fetchMock = vi.fn<typeof fetch>();

/** A NorthCX server that knows two people by their keys. */
const people: Record<string, string> = { [ANA]: 'Ana', [BEN]: 'Ben' };
const answers = new Map<string, () => Response>();
const keyOf = (init?: RequestInit) =>
  new Headers(init?.headers).get('authorization')!.replace('Bearer ', '');
const northcx: typeof fetch = async (url, init) => {
  const name = people[keyOf(init)];
  if (!name)
    return Response.json(
      { error: { code: 'unauthorized', message: 'Missing or invalid API key' } },
      { status: 401 },
    );
  const { pathname } = new URL(String(url));
  if (pathname === '/v1/me')
    return Response.json({ name, openMode: false, permissions: ['approvals:decide'] });
  return answers.get(pathname)?.() ?? Response.json({ pathname });
};

it('gives every tab its own route names', () => {
  const groups = [
    agentsRoutes,
    alertsRoutes,
    analyticsRoutes,
    auditLogRoutes,
    automationsRoutes,
    channelRoutes,
    shopRoutes,
    systemRoutes,
    connectionRoutes,
    conversationsRoutes,
    costsRoutes,
    customersRoutes,
    inboxRoutes,
    knowledgeRoutes,
    peopleRoutes,
    policiesRoutes,
    qualityRoutes,
    simulationsRoutes,
  ];
  // In one flat list, a name used twice would silently replace the other tab's route.
  const names = groups.flatMap((routes) => Object.keys(routes));

  expect(new Set(names).size).toBe(names.length);
  expect(Object.keys(northcxRouter._def.procedures).sort()).toEqual(names.sort());
});

const caller = (userId: string | null, ctx: object = {}) =>
  northcxRouter.createCaller({ serverDB: db, userId, ...ctx } as never);
const modelOf = async (userId: string) =>
  new ConnectorModel(db, userId, undefined, await KeyVaultsGateKeeper.initWithEnvKey());
const rowsOf = (userId: string) =>
  db.select().from(userConnectors).where(eq(userConnectors.userId, userId));

beforeEach(async () => {
  vi.stubEnv('NORTHCX_API_URL', API);
  vi.stubEnv('KEY_VAULTS_SECRET', 'Q10pwdq00KXUu9R+c8A8p4PSlIRWi7KwgUophBtkHVk=');
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockImplementation(northcx);
  await db.delete(users);
  await db.insert(users).values([{ id: 'ana' }, { id: 'ben' }]);
});

afterEach(async () => {
  await db.delete(users);
  answers.clear();
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('northcxRouter without a usable key', () => {
  const calls = {
    agents: (userId: string) => caller(userId).agents(),
    approvals: (userId: string) => caller(userId).approvals(),
    conversation: (userId: string) => caller(userId).conversation({ sessionId: 's1' }),
    conversations: (userId: string) => caller(userId).conversations({}),
    decide: (userId: string) => caller(userId).decide({ approved: true, id: 'a1' }),
    handoffs: (userId: string) => caller(userId).handoffs(),
    overview: (userId: string) => caller(userId).overview(),
    reply: (userId: string) => caller(userId).reply({ id: 'h1', text: 'Hello' }),
    resolve: (userId: string) =>
      caller(userId).resolve({ id: 'h1', note: 'Done', returnToAgent: true }),
    settleApproval: (userId: string) =>
      caller(userId).settleApproval({ happened: true, id: 'a1', note: 'Paid' }),
    customer: (userId: string) => caller(userId).customer({ customerId: 'c-1' }),
    customersEnabled: (userId: string) => caller(userId).customersEnabled(),
    documents: (userId: string) => caller(userId).documents({}),
    findOrder: (userId: string) => caller(userId).findOrder({ orderNumber: '1042' }),
    importFile: (userId: string) =>
      caller(userId).importFile({ base64: '', filename: 'a.txt', sourceId: 'help' }),
    tag: (userId: string) => caller(userId).tag({ on: true, sessionId: 's1', tag: 'late' }),
  };

  it.each(Object.entries(calls))('%s calls nothing for a person with no key', async (_, run) => {
    await caller('ana').connect({ key: ANA });
    fetchMock.mockClear();

    await expect(run('ben')).rejects.toMatchObject({
      code: 'PRECONDITION_FAILED',
      message: 'Connect NorthCX first.',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses someone who is not signed in', async () => {
    await expect(caller(null).approvals()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('never sends a key when the connector names another address', async () => {
    const model = await modelOf('ana');
    const { connectorId } = await caller('ana').connect({ key: ANA });
    await model.update(connectorId, { mcpServerUrl: 'http://elsewhere.test/v1/mcp' });
    fetchMock.mockClear();

    await expect(caller('ana').approvals()).rejects.toMatchObject({ code: 'PRECONDITION_FAILED' });
    await expect(caller('ana').status()).resolves.toEqual({
      configured: true,
      connected: false,
      permissions: [],
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stops using the key once the operator points the app at another server', async () => {
    await caller('ana').connect({ key: ANA });
    fetchMock.mockClear();
    vi.stubEnv('NORTHCX_API_URL', 'http://other.test');

    await expect(caller('ana').approvals()).rejects.toMatchObject({ code: 'PRECONDITION_FAILED' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('says so when the server address is not set', async () => {
    await caller('ana').connect({ key: ANA });
    fetchMock.mockClear();
    vi.stubEnv('NORTHCX_API_URL', '');

    await expect(caller('ana').status()).resolves.toEqual({
      configured: false,
      connected: false,
      permissions: [],
    });
    for (const run of [() => caller('ana').approvals(), () => caller('ana').connect({ key: ANA })])
      await expect(run()).rejects.toMatchObject({
        code: 'PRECONDITION_FAILED',
        message: 'NORTHCX_API_URL is not set on this server.',
      });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['ftp://northcx.test', 'http://northcx.test/v1', 'http://user:pw@northcx.test'])(
    'refuses to work with the address %s',
    async (url) => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.stubEnv('NORTHCX_API_URL', url);

      await expect(caller('ana').connect({ key: ANA })).rejects.toThrow();
      expect(fetchMock).not.toHaveBeenCalled();
      vi.mocked(console.error).mockRestore();
    },
  );
});

describe('northcxRouter.connect', () => {
  it('stores the key encrypted on a new connector and never returns it', async () => {
    const result = await caller('ana').connect({ key: `  ${ANA}  ` });
    const [row] = await rowsOf('ana');

    expect(result).toEqual({ connectorId: row.id, name: 'Ana' });
    expect(JSON.stringify(row)).not.toContain(ANA);
    expect(row).toMatchObject({
      identifier: 'northcx',
      isEnabled: true,
      mcpConnectionType: 'http',
      mcpServerUrl: MCP,
      status: 'disconnected',
      workspaceId: null,
    });
    const status = await caller('ana').status();
    expect(status).toEqual({
      configured: true,
      connected: true,
      name: 'Ana',
      permissions: ['approvals:decide'],
    });
    await expect((await modelOf('ana')).findById(row.id)).resolves.toMatchObject({
      credentials: { token: ANA, type: 'bearer' },
    });
  });

  it('updates the connector it finds instead of adding a second one', async () => {
    const old = await (
      await modelOf('ana')
    ).create({
      identifier: 'northcx',
      mcpConnectionType: 'stdio',
      mcpStdioConfig: { command: 'other' },
      name: 'Mine',
      sourceType: 'marketplace',
      status: 'connected',
    });

    await expect(caller('ana').connect({ key: ANA })).resolves.toEqual({
      connectorId: old.id,
      name: 'Ana',
    });
    const rows = await rowsOf('ana');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      mcpConnectionType: 'http',
      mcpServerUrl: MCP,
      mcpStdioConfig: null,
      status: 'disconnected',
    });
  });

  it('keeps one connector when two tabs connect at once', async () => {
    const [a, b] = await Promise.all([
      caller('ana').connect({ key: ANA }),
      caller('ana').connect({ key: ANA }),
    ]);

    expect(a.connectorId).toBe(b.connectorId);
    expect(await rowsOf('ana')).toHaveLength(1);
  });

  it('saves nothing when NorthCX does not know the key', async () => {
    const error = await caller('ana')
      .connect({ key: 'ncx_wrong' })
      .catch((caught) => caught);

    expect(error).toMatchObject({ code: 'PRECONDITION_FAILED' });
    expect(error.message).not.toContain('ncx_wrong');
    expect(await rowsOf('ana')).toHaveLength(0);
  });

  it('refuses text that cannot be a key before sending it', async () => {
    await expect(caller('ana').connect({ key: 'my key €' })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses a NorthCX server without access keys, where any text would pass', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ name: 'anonymous', openMode: true, permissions: [] }),
    );

    await expect(caller('ana').connect({ key: 'anything' })).rejects.toMatchObject({
      code: 'PRECONDITION_FAILED',
    });
    expect(await rowsOf('ana')).toHaveLength(0);
  });
});

describe('northcxRouter with a key', () => {
  beforeEach(async () => {
    await caller('ana').connect({ key: ANA });
    await caller('ben').connect({ key: BEN });
    fetchMock.mockClear();
  });

  it("uses each person's own key, in a workspace too", async () => {
    await caller('ana').decide({ approved: true, id: 'a1' });
    await caller('ben', { workspaceId: 'team' }).decide({ approved: true, id: 'a2' });

    expect(fetchMock.mock.calls.map(([url, init]) => [String(url), keyOf(init)])).toEqual([
      [`${API}/v1/approvals/a1/decision`, ANA],
      [`${API}/v1/approvals/a2/decision`, BEN],
    ]);
  });

  it.each([undefined, '', '   '])('needs a reason to reject (%j)', async (note) => {
    await expect(caller('ana').decide({ approved: false, id: 'a1', note })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      message: 'Say why you are rejecting this.',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['Late', 'late order', '', '-late', '../x', 'a'.repeat(41)])(
    'refuses the tag %j without asking NorthCX',
    async (tag) => {
      await caller('ana').connect({ key: ANA });
      fetchMock.mockClear();

      await expect(caller('ana').tag({ on: true, sessionId: 's1', tag })).rejects.toMatchObject({
        code: 'BAD_REQUEST',
        message: expect.stringMatching(/^A tag has up to 40 letters/),
      });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('passes a rejection and its reason on, and returns what NorthCX decided', async () => {
    const decided = {
      customerRef: null,
      id: 'a1',
      resume: { reply: 'Sorry' },
      state: 'rejected',
    };
    answers.set('/v1/approvals/a1/decision', () => Response.json(decided));

    await expect(
      caller('ana').decide({ approved: false, id: 'a1', note: ' Too late ' }),
    ).resolves.toEqual(decided);
    expect(JSON.parse(fetchMock.mock.calls[0][1]!.body as string)).toEqual({
      approved: false,
      note: 'Too late',
    });
  });

  it('saves a review with the person’s own key, and shows why NorthCX refuses one', async () => {
    const review = {
      failures: ['wrong_answer'],
      handoff: 'needed' as const,
      note: 'The refund rule changed',
      verdict: 'wrong' as const,
    };
    answers.set('/v1/sessions/s1/review', () => Response.json({ saved: true }));
    await caller('ana').review({ ...review, sessionId: 's1' });

    const init = fetchMock.mock.calls[0][1]!;
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).toEqual(review);

    answers.set('/v1/sessions/s1/review', () =>
      Response.json({ error: { message: 'say what went wrong' } }, { status: 400 }),
    );
    await expect(
      caller('ana').review({ ...review, failures: [], sessionId: 's1' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'say what went wrong' });
  });

  it('names one customer in one way', async () => {
    await caller('ana').customer({ customerId: ' c-1 ' });
    expect(JSON.parse(fetchMock.mock.calls[0][1]!.body as string)).toEqual({ customerId: 'c-1' });

    const both = { customerId: 'c-1', sessionId: 's1' };
    await expect(caller('ana').customer(both)).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    await expect(caller('ana').customer({ customerId: ' ' })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('hands an uploaded file on byte for byte', async () => {
    const bytes = Buffer.from([0x25, 0x50, 0x44, 0x46, 0xff, 0, 0x0a]);

    await caller('ana').importFile({
      base64: bytes.toString('base64'),
      filename: 'refunds.pdf',
      sourceId: 'help',
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(`${API}/v1/knowledge/sources/help/import?filename=refunds.pdf`);
    expect(Buffer.from(init!.body as Uint8Array)).toEqual(bytes);
  });

  it('takes a file of 10 MB and refuses a larger one', async () => {
    const upload = (size: number) =>
      caller('ana').importFile({
        base64: Buffer.alloc(size).toString('base64'),
        filename: 'big.pdf',
        sourceId: 'help',
      });

    await upload(10 * 1024 * 1024);
    expect(fetchMock).toHaveBeenCalledOnce();
    await expect(upload(10 * 1024 * 1024 + 3)).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('does not save a document without text', async () => {
    await expect(
      caller('ana').saveDocument({ externalId: 'd1', sourceId: 'help', text: ' \n', title: 'A' }),
    ).rejects.toMatchObject({ message: 'Write the document’s text first.' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('repeats a website with the same settings it was read with', async () => {
    await caller('ana').readWebsite({ ...WEBSITE, sourceId: 'help' });
    await caller('ana').scheduleWebsite({ ...WEBSITE, everyHours: 24, sourceId: 'help' });

    expect(
      fetchMock.mock.calls.map(([url, init]) => [
        new URL(String(url)).pathname,
        JSON.parse(init!.body as string),
      ]),
    ).toEqual([
      ['/v1/knowledge/sources/help/crawl', WEBSITE],
      ['/v1/knowledge/sources/help/schedule', { ...WEBSITE, everyHours: 24 }],
    ]);
  });

  it('never reports a refused key as the session of this app ending', async () => {
    delete people[ANA];
    try {
      await expect(caller('ana').approvals()).rejects.toMatchObject({
        code: 'PRECONDITION_FAILED',
      });
      await expect(caller('ana').status()).resolves.toEqual({
        configured: true,
        connected: false,
        permissions: [],
      });
    } finally {
      people[ANA] = 'Ana';
    }
  });

  it.each([
    [400, 'BAD_REQUEST'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'CONFLICT'],
    [429, 'TOO_MANY_REQUESTS'],
    [502, 'INTERNAL_SERVER_ERROR'],
    [503, 'SERVICE_UNAVAILABLE'],
  ])('shows what NorthCX said with status %i', async (status, code) => {
    answers.set('/v1/handoffs/h1/reply', () =>
      Response.json({ error: { code: 'x', message: 'The reason' } }, { status }),
    );

    await expect(caller('ana').reply({ id: 'h1', text: 'Hello' })).rejects.toMatchObject({
      code,
      message: 'The reason',
    });
  });

  it('shows in status that NorthCX cannot be reached, not that the key is gone', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    await expect(caller('ana').status()).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
  });

  it.each([
    ['an API key', { apiKeyScopes: ['*'] }],
    ['a command-line login', { oidcAuth: { sub: 'ana' }, oidcClientId: 'northcx-cli' }],
  ])('lets %s read but not act for the person', async (_, ctx) => {
    const agent = caller('ana', ctx);
    answers.set('/v1/approvals', () => Response.json({ approvals: [] }));

    await expect(agent.approvals()).resolves.toEqual([]);
    fetchMock.mockClear();

    for (const run of [
      () => agent.connect({ key: BEN }),
      () => agent.decide({ approved: true, id: 'a1' }),
      () => agent.decideDraft({ action: 'send', id: 'd1' }),
      () => agent.reply({ id: 'h1', text: 'Hello' }),
      () => agent.resolve({ id: 'h1', note: 'Done', returnToAgent: true }),
      () => agent.tag({ on: true, sessionId: 's1', tag: 'late' }),
      () => agent.customer({ customerId: 'c-1' }),
      () => agent.findOrder({ orderNumber: '1042' }),
      () => agent.revealCustomer({ customer: { customerId: 'c-1' }, reason: 'A good reason' }),
      () => agent.addCustomerNote({ customer: { customerId: 'c-1' }, note: 'A note' }),
      () => agent.deleteCustomerNote({ customer: { customerId: 'c-1' }, id: 'n1' }),
      () =>
        agent.removeCustomerFact({ customer: { customerId: 'c-1' }, id: 'f1', reason: 'Asked' }),
      () => agent.exportCustomer({ customer: { customerId: 'c-1' }, reason: 'She asked us' }),
      () => agent.eraseCustomer({ customer: { customerId: 'c-1' }, reason: 'She asked us' }),
      () => agent.eraseConversation({ id: 's1' }),
      () => agent.setCustomersEnabled({ enabled: false }),
      () =>
        agent.review({
          failures: [],
          handoff: 'not_applicable',
          note: '',
          sessionId: 's1',
          verdict: 'correct',
        }),
      () => agent.opinion({ sessionId: 's1' }),
      () => agent.addCoachingNote({ about: 'Ben', note: 'Well done', sessionId: 's1' }),
      () => agent.deleteCoachingNote({ id: 'n1' }),
      () => agent.createAccessKey({ name: 'Me', role: 'admin' }),
      () => agent.removeAccessKey({ id: 'k1' }),
      () => agent.resetScorecard(),
      () => agent.createTest({ agent: 'support', name: 't', turns: [{ say: 'Hi' }] }),
      () => agent.updateTest({ agent: 'support', name: 't', turns: [{ say: 'Hi' }] }),
      () => agent.deleteTest({ name: 't' }),
      () => agent.draftTest({ sessionId: 's1' }),
      () => agent.runTests({ agent: 'support', mode: 'live' }),
      () => agent.saveAgent({ spec: { id: 'support', instructions: 'Hi', tools: [] } }),
      () => agent.saveAutomation({ definition: AUTOMATION, isNew: true }),
      () => agent.changeAutomation({ action: 'approve', id: 'weekly' }),
      () => agent.runAutomation({ id: 'weekly' }),
      () => agent.answerAutomationRun({ approve: true, id: 'run-1' }),
      () => agent.switchAutomations({ enabled: true }),
      () => agent.createAgent({ id: 'returns', note: '', params: {}, template: 'returns' }),
      () => agent.savePolicy({ ...POLICY, appliesTo: [], name: 'Short replies' }),
      () => agent.tryPolicy(POLICY),
      () => agent.decidePolicy({ decision: 'approve', id: 'p1' }),
      () => agent.releaseAgent({ environment: 'production', id: 'support', version: 1 }),
      () => agent.decideRelease({ decision: 'approve', id: 'r1' }),
      () => agent.rollBackAgent({ id: 'support' }),
      () =>
        agent.tryAgent({
          history: [],
          message: 'Hi',
          spec: { id: 'support', instructions: 'Hi', tools: [] },
        }),
      () =>
        agent.saveScorecard({
          criteria: [{ check: 'no_errors', id: 'a', label: 'No error', weight: 1 }],
          passMark: 70,
          sample: 0.1,
        }),
      () => agent.settleApproval({ happened: true, id: 'a1', note: 'Paid' }),
      () => agent.createKnowledgeSource({ id: 'help', name: 'Help' }),
      () => agent.changeKnowledgeSource({ id: 'help', name: 'Help', staleAfterDays: null }),
      () => agent.deleteKnowledgeSource({ id: 'help' }),
      () => agent.saveDocument({ externalId: 'd1', sourceId: 'help', text: 'Hi', title: 'Hi' }),
      () => agent.deleteDocument({ externalId: 'd1', sourceId: 'help' }),
      () => agent.importFile({ base64: 'SGk=', filename: 'a.txt', sourceId: 'help' }),
      () => agent.readWebsite({ ...WEBSITE, sourceId: 'help' }),
      () => agent.scheduleWebsite({ ...WEBSITE, everyHours: 24, sourceId: 'help' }),
      () => agent.enableSchedule({ enabled: true, id: 's1' }),
      () => agent.deleteSchedule({ id: 's1' }),
    ])
      await expect(run()).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
