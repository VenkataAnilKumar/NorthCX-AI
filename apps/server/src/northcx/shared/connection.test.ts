// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { northcxRouter } from '..';
import { passFor } from './pass';

const SERVER = 'http://northcx.test:8010';
const MCP = `${SERVER}/v1/mcp`;

const { createUnlessIdentifierHeld, findById, findScopedByIdentifier, update } = vi.hoisted(() => ({
  createUnlessIdentifierHeld: vi.fn(),
  findById: vi.fn(),
  findScopedByIdentifier: vi.fn(),
  update: vi.fn(),
}));

vi.mock('@/database/core/db-adaptor', () => ({ getServerDB: async () => ({}) }));
vi.mock('@/database/models/user', () => ({ UserModel: { findById } }));
vi.mock('@/server/modules/KeyVaultsEncrypt', () => ({
  KeyVaultsGateKeeper: { initWithEnvKey: async () => ({}) },
}));
vi.mock('@/database/models/connector', () => ({
  ConnectorModel: class {
    createUnlessIdentifierHeld = createUnlessIdentifierHeld;
    findScopedByIdentifier = findScopedByIdentifier;
    update = update;
  },
}));

const fetchMock = vi.fn<typeof fetch>();
const status = (context: Record<string, unknown> = {}) =>
  northcxRouter.createCaller({ userId: 'u1', ...context } as never).status();

/** What the agent server answers: to a pass on /v1/people/sign-in, and to a key on /v1/me. */
const agentServer = (signIn: { body?: unknown; status?: number }, keys: string[] = []) =>
  fetchMock.mockImplementation(async (url, init) => {
    const token = (init!.headers as Record<string, string>).Authorization.slice('Bearer '.length);
    if (new URL(String(url)).pathname === '/v1/people/sign-in')
      return Response.json(signIn.body ?? { error: { message: 'no' } }, { status: signIn.status });
    return keys.includes(token)
      ? Response.json({ name: 'Old key', permissions: ['approvals:read'] })
      : Response.json({ error: { message: 'no' } }, { status: 401 });
  });

const saved = (token: string, status = 'connected') =>
  findScopedByIdentifier.mockResolvedValue({
    credentials: { token, type: 'bearer' },
    id: 'c1',
    mcpServerUrl: MCP,
    status,
  });

const savedToken = () => JSON.parse(update.mock.calls[0][1].credentials).token;

const answerFor = (state: string, needsFirstAdmin = false) => ({
  body: {
    name: 'Ana',
    needsFirstAdmin,
    permissions: state === 'active' ? ['keys:manage'] : [],
    state,
  },
});

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('NORTHCX_API_URL', SERVER);
  vi.stubEnv('NORTHCX_APP_SECRET', 's'.repeat(40));
  findScopedByIdentifier.mockResolvedValue(null);
  update.mockResolvedValue({ id: 'c1' });
  createUnlessIdentifierHeld.mockResolvedValue({ created: { id: 'c9' } });
  findById.mockResolvedValue({
    email: 'ana@example.com',
    emailVerified: true,
    fullName: 'Ana García',
    username: 'ana',
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe('status, for somebody signed in', () => {
  it('tells the agent server who they are, and shows that they wait for a role', async () => {
    agentServer(answerFor('waiting', true));

    await expect(status()).resolves.toEqual({
      configured: true,
      connected: false,
      email: 'ana@example.com',
      needsFirstAdmin: true,
      permissions: [],
      signIn: 'waiting',
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(`${SERVER}/v1/people/sign-in`);
    expect(init!.headers).toMatchObject({ Authorization: `Bearer ${passFor('u1')}` });
    expect(JSON.parse(init!.body as string)).toEqual({
      email: 'ana@example.com',
      emailConfirmed: true,
      name: 'Ana García',
    });
    expect(createUnlessIdentifierHeld).not.toHaveBeenCalled();
  });

  it('connects them and their assistants once they have a role', async () => {
    agentServer(answerFor('active'));

    await expect(status()).resolves.toEqual({
      configured: true,
      connected: true,
      connectorId: 'c9',
      name: 'Ana',
      permissions: ['keys:manage'],
      signIn: 'active',
    });
    const [connector] = createUnlessIdentifierHeld.mock.calls[0];
    expect(connector).toMatchObject({ identifier: 'northcx', mcpServerUrl: MCP });
    expect(JSON.parse(connector.credentials)).toEqual({ token: passFor('u1'), type: 'bearer' });
  });

  it('writes nothing on later visits, and asks for the tools only while they are missing', async () => {
    agentServer(answerFor('active'));
    saved(passFor('u1')!);
    await expect(status()).resolves.not.toHaveProperty('connectorId');

    saved(passFor('u1')!, 'disconnected');
    await expect(status()).resolves.toMatchObject({ connectorId: 'c1' });
    expect(update).not.toHaveBeenCalled();
  });

  it('replaces a key from before once they have a role', async () => {
    agentServer(answerFor('active'), ['old']);
    saved('old');

    await expect(status()).resolves.toMatchObject({ connected: true, name: 'Ana' });
    expect(savedToken()).toBe(passFor('u1'));
  });

  it('lets them go on with a key from before while they wait', async () => {
    agentServer(answerFor('waiting'), ['old']);
    saved('old');

    await expect(status()).resolves.toEqual({
      configured: true,
      connected: true,
      name: 'Old key',
      permissions: ['approvals:read'],
    });
    expect(update).not.toHaveBeenCalled();
  });

  it('does not let somebody who was removed go on with a key from before', async () => {
    agentServer(answerFor('removed'), ['old']);
    saved('old');

    await expect(status()).resolves.toMatchObject({ connected: false, signIn: 'removed' });
    expect(savedToken()).toBe(passFor('u1'));
  });

  it.each([400, 401, 404])(
    'says what to do when the agent server answers a sign-in with %i',
    async (code) => {
      agentServer({ status: code }, ['old']);
      await expect(status()).rejects.toMatchObject({
        code: 'PRECONDITION_FAILED',
        message: expect.stringContaining('the same NORTHCX_APP_SECRET'),
      });

      saved('old');
      await expect(status()).resolves.toMatchObject({ connected: true, name: 'Old key' });
    },
  );

  it('does not take an agent server in trouble for a missing role', async () => {
    agentServer({ status: 503 }, ['old']);
    saved('old');
    await expect(status()).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
  });
});

describe('status, for others', () => {
  it('does not take the pass of somebody without a role for a connection', async () => {
    const pass = passFor('u1')!;
    vi.stubEnv('NORTHCX_APP_SECRET', '');
    fetchMock.mockResolvedValue(Response.json({ name: 'Ana', permissions: [], role: 'no_role' }));
    saved(pass);
    await expect(status()).resolves.toEqual({
      configured: true,
      connected: false,
      permissions: [],
    });
  });

  it('signs nobody in for a program that uses the app’s API', async () => {
    agentServer(answerFor('active'));
    await expect(status({ apiKeyScopes: null })).resolves.toMatchObject({ connected: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks for a key without the shared secret, as before', async () => {
    vi.stubEnv('NORTHCX_APP_SECRET', '');
    agentServer(answerFor('active'), ['old']);
    await expect(status()).resolves.toEqual({
      configured: true,
      connected: false,
      permissions: [],
    });
    saved('old');
    await expect(status()).resolves.toMatchObject({ connected: true, name: 'Old key' });
  });
});
