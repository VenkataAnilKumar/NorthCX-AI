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

    expect(await new PluginStore().getPluginList('en-US')).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it.each([
    [undefined, 'index.en-US.json'],
    ['en-US', 'index.en-US.json'],
    ['fr-FR', 'index.fr-FR.json'],
  ])('reads the index for %s', async (locale, file) => {
    const fetchSpy = mockIndex();

    expect(await new PluginStore(baseURL).getPluginList(locale)).toEqual([
      { identifier: 'weather' },
    ]);
    expect(fetchSpy).toHaveBeenCalledWith(`${baseURL}/${file}`, expect.anything());
  });
});
