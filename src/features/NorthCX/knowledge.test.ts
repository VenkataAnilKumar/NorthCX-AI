import type { NorthCXCrawl } from '@lobechat/types';
import { describe, expect, it } from 'vitest';

import { crawlSummary, idFrom, isWebPage, pathsFrom, repeatLabel, reviewedAt } from './knowledge';

const crawl = (extra: Partial<NorthCXCrawl> = {}): NorthCXCrawl => ({
  created: 0,
  fetched: 0,
  finishedAt: null,
  host: 'help.test',
  jobId: 'c1',
  message: null,
  pruned: 0,
  skipped: {},
  sourceId: 'help',
  startedAt: 0,
  state: 'done',
  unchanged: 0,
  updated: 0,
  ...extra,
});

describe('idFrom', () => {
  it.each([
    ['Help centre', 'help-centre'],
    ['  Café & Größe!  ', 'cafe-gro-e'],
    ['Returns (2026)', 'returns-2026'],
    ['ヘルプ', 'fallback'],
    ['---', 'fallback'],
  ])('%j → %s', (name, id) => {
    expect(idFrom(name, 'fallback')).toBe(id);
  });

  it('stays short, and does not end in a hyphen where it is cut', () => {
    expect(idFrom(`${'a'.repeat(59)} policy`, 'fallback')).toBe('a'.repeat(59));
  });
});

describe('pathsFrom', () => {
  it('splits on commas, spaces and lines, and starts each path with a slash', () => {
    expect(pathsFrom(' help, /faq/\n/returns ')).toEqual(['/help', '/faq/', '/returns']);
    expect(pathsFrom('  ')).toEqual([]);
  });
});

describe('crawlSummary', () => {
  it('says what changed, what was skipped and why it stopped', () => {
    expect(
      crawlSummary(
        crawl({
          created: 3,
          fetched: 12,
          message: 'Stopped at the time or size limit',
          pruned: 1,
          skipped: { 'another host': 4, 'not a page': 1 },
          state: 'stopped',
          unchanged: 9,
        }),
      ),
    ).toBe(
      'Stopped early. 12 pages read: 3 new, 9 the same, 1 removed. Skipped: 4 another host, 1 not a page. Stopped at the time or size limit.',
    );
  });

  it('leaves out what did not happen', () => {
    expect(crawlSummary(crawl({ created: 1, fetched: 1 }))).toBe('Finished. 1 page read: 1 new.');
    expect(crawlSummary(crawl({ state: 'running' }))).toBe('Reading now. 0 pages read.');
  });
});

describe('repeatLabel', () => {
  it('names the choices of the form, and any other interval by its hours', () => {
    expect([24, 168, 1, 6].map(repeatLabel)).toEqual([
      'Every day',
      'Every week',
      'Every hour',
      'Every 6 hours',
    ]);
  });
});

describe('documents', () => {
  it('counts from the review date, and from the day it was added without one', () => {
    expect(reviewedAt({ ingestedAt: 20, sourceUpdatedAt: 10 })).toBe(10);
    expect(reviewedAt({ ingestedAt: 20, sourceUpdatedAt: null })).toBe(20);
  });

  it('knows pages read from a website by their id', () => {
    expect(isWebPage({ externalId: 'web:help.test/refunds' })).toBe(true);
    expect(isWebPage({ externalId: 'file:web.pdf' })).toBe(false);
  });
});
