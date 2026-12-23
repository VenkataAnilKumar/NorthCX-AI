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

    await expect(service.approvals()).resolves.toEqual([{ id: 'a' }]);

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
    ['/v1/handoffs/h1/reply', () => service.reply('h1', 'Hello'), { text: 'Hello' }],
    [
      '/v1/handoffs/h1/resolve',
      () => service.resolve('h1', 'Called them', false),
      { note: 'Called them', returnToAgent: false },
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
