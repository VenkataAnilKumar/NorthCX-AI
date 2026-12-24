import { afterEach, beforeEach, expect, vi } from 'vitest';

import { NorthCXError } from './client';

/** For tests of what the app sends to the agent server, and what it makes of the answer. */
export const SERVER = 'http://northcx.test:8010';
export const KEY = 'ncx_secret_key';
export const fetchMock = vi.fn<typeof fetch>();

export const answer = (body: unknown, status = 200) =>
  fetchMock.mockImplementation(async () => new Response(JSON.stringify(body), { status }));

export const sent = (index = 0) => {
  const [url, init] = fetchMock.mock.calls[index];
  return { init: init!, url: String(url) };
};

export const failure = async (promise: Promise<unknown>) => {
  const error = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(NorthCXError);
  return error as NorthCXError;
};

/** That the last request posted this JSON there, with the key and without following a redirect. */
export const expectPosted = (path: string, body: unknown) => {
  const { init, url } = sent();
  expect(url).toBe(`${SERVER}${path}`);
  expect(init).toMatchObject({ method: 'POST', redirect: 'error' });
  expect(init.headers).toEqual({
    'Authorization': `Bearer ${KEY}`,
    'Content-Type': 'application/json',
  });
  expect(JSON.parse(init.body as string)).toEqual(body);
};

export const mockAgentServer = () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
};
