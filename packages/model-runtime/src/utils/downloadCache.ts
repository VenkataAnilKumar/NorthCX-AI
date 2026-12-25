interface CacheEntry {
  expiresAt: number;
  promise: Promise<unknown>;
  /** Byte size once the download settles; 0 while in flight. */
  size: number;
}

export interface DownloadCacheOptions {
  /** Values larger than this are returned but not kept. */
  maxEntryBytes: number;
  /** Total bytes kept across settled entries; least recently used entries are evicted first. */
  maxTotalBytes: number;
  ttlMs: number;
}

/**
 * Short-lived in-process cache for downloads, keyed by URL and sharing one byte budget across
 * value kinds. Callers must namespace keys per value kind so one key always maps to one value type.
 *
 * Only successful downloads are kept; concurrent requests for the same key share one download.
 */
export class DownloadCache {
  private readonly entries = new Map<string, CacheEntry>();
  private totalBytes = 0;

  constructor(
    private readonly options: DownloadCacheOptions,
    private readonly now: () => number = Date.now,
  ) {}

  get size() {
    return this.entries.size;
  }

  get bytes() {
    return this.totalBytes;
  }

  clear() {
    this.entries.clear();
    this.totalBytes = 0;
  }

  async get<T>(key: string, loader: () => Promise<T>, sizeOf: (value: T) => number): Promise<T> {
    const existing = this.entries.get(key);
    if (existing) {
      if (existing.expiresAt > this.now()) {
        // Refresh LRU order: Map iteration follows insertion order.
        this.entries.delete(key);
        this.entries.set(key, existing);
        return existing.promise as Promise<T>;
      }
      this.remove(key, existing);
    }

    const promise = loader();
    const entry: CacheEntry = {
      expiresAt: this.now() + this.options.ttlMs,
      promise,
      size: 0,
    };
    this.entries.set(key, entry);

    try {
      const value = await promise;
      // The entry may have been cleared or replaced while the download was in flight.
      if (this.entries.get(key) !== entry) return value;

      const size = sizeOf(value);
      if (size > this.options.maxEntryBytes) {
        this.entries.delete(key);
        return value;
      }

      entry.size = size;
      this.totalBytes += size;
      this.evictOverflow();
      return value;
    } catch (error) {
      if (this.entries.get(key) === entry) this.entries.delete(key);
      throw error;
    }
  }

  private remove(key: string, entry: CacheEntry) {
    this.entries.delete(key);
    this.totalBytes -= entry.size;
  }

  private evictOverflow() {
    for (const [key, entry] of this.entries) {
      if (this.totalBytes <= this.options.maxTotalBytes) return;
      // In-flight entries have no size yet and are kept so their waiters still dedupe.
      if (entry.size > 0) this.remove(key, entry);
    }
  }
}
