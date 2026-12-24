// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { fetchMock, KEY, mockAgentServer, SERVER } from '@/server/northcx/shared/testing';

import { CostsApi } from './api';

const service = new CostsApi(SERVER, KEY);

mockAgentServer();

describe('CostsApi', () => {
  it('loads the use of a period together with the prices', async () => {
    fetchMock.mockImplementation(
      async (url) =>
        new Response(
          JSON.stringify(String(url).includes('prices') ? { models: [] } : { currency: 'USD' }),
        ),
    );
    expect(await service.costs(30)).toEqual({ currency: 'USD', prices: { models: [] } });
    expect(fetchMock.mock.calls.map(([url]) => String(url).replace(SERVER, ''))).toEqual([
      '/v1/usage?days=30',
      '/v1/models/prices',
    ]);
  });

  it('names a model with any signs in it when its price is removed', async () => {
    fetchMock.mockImplementation(async () => new Response('{"cleared":true}'));
    await service.removePrice('openrouter:meta/llama & co');
    const [url, init] = fetchMock.mock.calls[0];
    expect(new URL(String(url)).searchParams.get('model')).toBe('openrouter:meta/llama & co');
    expect(init?.method).toBe('DELETE');
  });
});
