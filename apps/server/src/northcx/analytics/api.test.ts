// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { fetchMock, KEY, mockAgentServer, SERVER } from '@/server/northcx/shared/testing';

import { AnalyticsApi } from './api';

const service = new AnalyticsApi(SERVER, KEY);

mockAgentServer();

describe('AnalyticsApi', () => {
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
});
