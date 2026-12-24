// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PluginStore } from './index';

const baseURL = 'https://plugins.example.com/index';

const mockIndex = () =>
  vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => Response.json({ plugins: [{ identifier: 'weather' }] }));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('PluginStore', () => {
  it('is empty and calls nobody when no index is set', async () => {
    const fetchSpy = mockIndex();

    expect(await new PluginStore().getPluginList()).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('reads the index', async () => {
    const fetchSpy = mockIndex();

    expect(await new PluginStore(baseURL).getPluginList()).toEqual([{ identifier: 'weather' }]);
    expect(fetchSpy).toHaveBeenCalledWith(`${baseURL}/index.en-US.json`, expect.anything());
  });
});
