// @vitest-environment node
import { runWithReference } from '@northcx/utils/server/reference';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { northcxRouter } from '..';

const REFERENCE = '3f9a1c2b4d5e';

vi.mock('@/database/core/db-adaptor', () => ({ getServerDB: async () => ({}) }));
vi.mock('@/server/modules/KeyVaultsEncrypt', () => ({
  KeyVaultsGateKeeper: { initWithEnvKey: async () => ({}) },
}));
const findScopedByIdentifier = vi.hoisted(() => vi.fn());
vi.mock('@/database/models/connector', () => ({
  ConnectorModel: class {
    findScopedByIdentifier = findScopedByIdentifier;
  },
}));

const fetchMock = vi.fn<typeof fetch>();
const agents = () => northcxRouter.createCaller({ userId: 'u1' } as never).agents();
const refused = (status: number, message: string) =>
  fetchMock.mockResolvedValue(Response.json({ error: { message } }, { status }));

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('NORTHCX_API_URL', 'http://northcx.test:8010');
  findScopedByIdentifier.mockResolvedValue({
    credentials: { token: 'ncx_ana', type: 'bearer' },
    id: 'c1',
    mcpServerUrl: 'http://northcx.test:8010/v1/mcp',
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe('the reference of a request', () => {
  it('goes to the agent server and ends the message of a fault', async () => {
    refused(500, 'Something went wrong in NorthCX. Its log says what.');

    await expect(runWithReference(REFERENCE, agents)).rejects.toMatchObject({
      code: 'INTERNAL_SERVER_ERROR',
      message: `Something went wrong in NorthCX. Its log says what. Reference: ${REFERENCE}`,
    });
    expect(fetchMock.mock.calls[0][1]!.headers).toMatchObject({ 'x-request-id': REFERENCE });
  });

  it('is shown when the agent server cannot be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(runWithReference(REFERENCE, agents)).rejects.toMatchObject({
      code: 'SERVICE_UNAVAILABLE',
      message: expect.stringMatching(
        new RegExp(`^Could not reach NorthCX.* Reference: ${REFERENCE}$`),
      ),
    });
  });

  it.each([
    [403, 'Your role cannot do this'],
    [409, 'Somebody else was first'],
    [429, 'Too many requests'],
    [501, 'Set NORTHCX_MASTER_KEY first'],
  ])('is left out of %i, which people can put right', async (status, message) => {
    refused(status, message);
    await expect(runWithReference(REFERENCE, agents)).rejects.toMatchObject({ message });
  });

  it('replaces the words of an error in the app itself, and keeps the error for the log', async () => {
    const bug = new TypeError('Cannot read properties of undefined');
    findScopedByIdentifier.mockRejectedValue(bug);
    await expect(runWithReference(REFERENCE, agents)).rejects.toMatchObject({
      cause: bug,
      code: 'INTERNAL_SERVER_ERROR',
      message: `Something went wrong in NorthCX. Reference: ${REFERENCE}`,
    });
  });
});
