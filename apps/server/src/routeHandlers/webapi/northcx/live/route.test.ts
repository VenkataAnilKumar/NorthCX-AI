// @vitest-environment node
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from './route';

const connection = vi.hoisted(() => ({
  current: {} as { baseUrl?: string; key?: string },
}));

vi.mock('@/server/routeHandlers/middleware/auth', () => ({
  checkAuth: (handler: any) => (req: Request) => handler(req, { serverDB: {}, userId: 'user-1' }),
}));
vi.mock('@/server/northcx/shared/procedures', () => ({
  findConnection: async () => connection.current,
}));

const open = (signal?: AbortSignal) =>
  GET(new Request('https://app.example/webapi/northcx/live', { signal }), {
    params: Promise.resolve({}),
  });

describe('live updates', () => {
  let agentServer: Server;
  let status: number;
  let received: { authorization?: string; left: boolean; url?: string };

  beforeEach(async () => {
    status = 200;
    received = { left: false };
    agentServer = createServer((req, res) => {
      received.authorization = req.headers.authorization;
      received.url = req.url;
      res.on('close', () => {
        received.left = true;
      });
      res.writeHead(status, { 'Content-Type': 'text/event-stream', 'Set-Cookie': 'a=b' });
      if (status === 200) res.write('event: changed\ndata: {"lists":["approvals"]}\n\n');
      else res.end('{"error":{}}');
    });
    await new Promise<void>((resolve) => agentServer.listen(0, '127.0.0.1', resolve));
    connection.current = {
      baseUrl: `http://127.0.0.1:${(agentServer.address() as AddressInfo).port}`,
      key: 'ncx_ana',
    };
  });

  afterEach(() => {
    agentServer.closeAllConnections();
    agentServer.close();
  });

  it('passes changes on as they come, with the person’s own key', async () => {
    const response = await open();
    expect(response.headers.get('content-type')).toBe('text/event-stream');
    expect(response.headers.get('set-cookie')).toBeNull();

    const reader = response.body!.getReader();
    const { value } = await reader.read();
    expect(new TextDecoder().decode(value)).toContain('"approvals"');
    expect(received).toMatchObject({ authorization: 'Bearer ncx_ana', url: '/v1/live' });
    await reader.cancel();
  });

  it('leaves the agent server when the browser goes away', async () => {
    const browser = new AbortController();
    const response = await open(browser.signal);
    const reading = response.body!.getReader();
    await reading.read();
    browser.abort();
    await expect(reading.read()).rejects.toThrow();
    await vi.waitFor(() => expect(received.left).toBe(true));
  });

  it('answers 404 to someone who has not connected a key', async () => {
    connection.current = { baseUrl: connection.current.baseUrl };
    expect((await open()).status).toBe(404);
    expect(received.url).toBeUndefined();
  });

  it.each([401, 501])('answers 503, never 401, when the agent server says %i', async (code) => {
    status = code;
    expect((await open()).status).toBe(503);
  });

  it('answers 503 when the agent server is not there', async () => {
    connection.current = { baseUrl: 'http://127.0.0.1:1', key: 'ncx_ana' };
    expect((await open()).status).toBe(503);
  });
});
