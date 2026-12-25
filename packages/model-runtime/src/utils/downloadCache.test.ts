import { describe, expect, it, vi } from 'vitest';

import { DownloadCache } from './downloadCache';

const createCache = (now = () => 0) => {
  const cache = new DownloadCache({ maxEntryBytes: 10, maxTotalBytes: 12, ttlMs: 1000 }, now);
  return {
    get bytes() {
      return cache.bytes;
    },
    get: (key: string, loader: () => Promise<string>) =>
      cache.get(key, loader, (value) => value.length),
    get size() {
      return cache.size;
    },
  };
};

describe('DownloadCache', () => {
  it('reuses a settled download for the same key', async () => {
    const cache = createCache();
    const loader = vi.fn().mockResolvedValue('abc');

    await expect(cache.get('a', loader)).resolves.toBe('abc');
    await expect(cache.get('a', loader)).resolves.toBe('abc');

    expect(loader).toHaveBeenCalledTimes(1);
    expect(cache.bytes).toBe(3);
  });

  it('shares one in-flight download across concurrent callers', async () => {
    const cache = createCache();
    let resolve!: (value: string) => void;
    const loader = vi.fn(() => new Promise<string>((r) => (resolve = r)));

    const first = cache.get('a', loader);
    const second = cache.get('a', loader);
    resolve('abc');

    await expect(Promise.all([first, second])).resolves.toEqual(['abc', 'abc']);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('does not cache failed downloads', async () => {
    const cache = createCache();
    const loader = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue('abc');

    await expect(cache.get('a', loader)).rejects.toThrow('boom');
    await expect(cache.get('a', loader)).resolves.toBe('abc');

    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('downloads again after the TTL expires', async () => {
    let now = 0;
    const cache = createCache(() => now);
    const loader = vi.fn().mockResolvedValueOnce('old').mockResolvedValue('new');

    await cache.get('a', loader);
    now = 1001;

    await expect(cache.get('a', loader)).resolves.toBe('new');
    expect(cache.bytes).toBe(3);
  });

  it('returns but does not keep values over the entry limit', async () => {
    const cache = createCache();
    const loader = vi.fn().mockResolvedValue('x'.repeat(11));

    await cache.get('a', loader);
    await cache.get('a', loader);

    expect(loader).toHaveBeenCalledTimes(2);
    expect(cache.size).toBe(0);
  });

  it('evicts least recently used entries past the total limit', async () => {
    const cache = createCache();

    await cache.get('a', async () => 'aaaaa');
    await cache.get('b', async () => 'bbbbb');
    // Touch `a` so `b` becomes the least recently used entry.
    await cache.get('a', async () => 'unused');
    await cache.get('c', async () => 'ccccc');

    const reload = vi.fn().mockResolvedValue('bbbbb');
    await cache.get('b', reload);

    expect(reload).toHaveBeenCalledTimes(1);
    expect(cache.bytes).toBeLessThanOrEqual(12);
  });
});
