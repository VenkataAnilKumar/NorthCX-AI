// @vitest-environment node
import { inspect } from 'node:util';

import { describe, expect, it } from 'vitest';

import { NorthCXClient, northcxMcpUrl } from './client';
import { failure, fetchMock, KEY, mockAgentServer, SERVER } from './testing';

const service = new NorthCXClient(SERVER, KEY);

mockAgentServer();

describe('NorthCXClient', () => {
  it('names the MCP address of the same server', () => {
    expect(northcxMcpUrl('http://northcx.test:8010/')).toBe('http://northcx.test:8010/v1/mcp');
  });

  it('says which status came back when the body has no message', async () => {
    fetchMock.mockResolvedValue(new Response('<h1>Bad gateway</h1>', { status: 502 }));

    expect(await failure(service.me())).toMatchObject({
      message: 'NorthCX answered with status 502',
      status: 502,
    });
  });

  it('does not take a page that is not JSON for a success', async () => {
    fetchMock.mockResolvedValue(new Response('<html></html>'));

    expect((await failure(service.me())).status).toBe(502);
  });

  it('reports a server it cannot reach, or a refused redirect, without the key', async () => {
    const cause = new TypeError('fetch failed');
    fetchMock.mockRejectedValue(cause);

    const error = await failure(service.me());

    expect(error).toMatchObject({ cause, status: 503 });
    expect(error.message).toContain('Could not reach NorthCX');
    expect(error.message).not.toContain('may still have gone through');
    expect(inspect(error, { depth: null })).not.toContain(KEY);
  });

  it('reports an answer that breaks off half way', async () => {
    const body = new ReadableStream({
      start: (controller) => controller.error(new TypeError('terminated')),
    });
    fetchMock.mockResolvedValue(new Response(body));

    expect((await failure(service.me())).status).toBe(503);
  });
});
