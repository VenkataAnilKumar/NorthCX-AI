import type { NorthCXCrawl, NorthCXKnowledgeDocument, NorthCXSaveStatus } from '@lobechat/types';

/** The action an agent needs before it can look anything up. */
export const SEARCH_TOOL = 'search_knowledge';

/** What NorthCX can read text from. */
export const FILE_TYPES = '.pdf,.docx,.pptx,.xlsx,.html,.htm,.md,.markdown,.txt';
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const FILE_RESULTS: Record<NorthCXSaveStatus, string> = {
  created: 'Added',
  unchanged: 'Already there, with the same text',
  updated: 'Replaced the earlier file with this name',
};

export const REPEATS = [
  { label: 'Only this once', value: '0' },
  { label: 'Every day', value: '24' },
  { label: 'Every week', value: '168' },
  { label: 'Every 30 days', value: '720' },
];

export const repeatLabel = (hours: number) =>
  REPEATS.find(({ value }) => value === String(hours))?.label ??
  (hours === 1 ? 'Every hour' : `Every ${hours} hours`);

export const isReading = ({ state }: Pick<NorthCXCrawl, 'state'>) => state === 'running';

/** The document came from a website, so reading that site again replaces its text. */
export const isWebPage = ({ externalId }: Pick<NorthCXKnowledgeDocument, 'externalId'>) =>
  externalId.startsWith('web:');

/** When a document's content was last known to be right; NorthCX counts staleness from here. */
export const reviewedAt = ({
  ingestedAt,
  sourceUpdatedAt,
}: Pick<NorthCXKnowledgeDocument, 'ingestedAt' | 'sourceUpdatedAt'>) =>
  sourceUpdatedAt || ingestedAt;

/** An id NorthCX accepts, made from a name; a name without a to z or digits gets the fallback. */
export const idFrom = (name: string, fallback: string) =>
  name
    .normalize('NFKD')
    .replaceAll(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll(/[^\da-z]+/g, '-')
    .slice(0, 60)
    .replaceAll(/^-+|-+$/g, '') || fallback;

/** `help, /faq/` → `/help`, `/faq/`. */
export const pathsFrom = (text: string) =>
  text
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((path) => (path.startsWith('/') ? path : `/${path}`));

export const countOf = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

const STATES: Record<string, string> = {
  done: 'Finished',
  failed: 'Failed',
  running: 'Reading now',
  stopped: 'Stopped early',
};

/** What one reading of a website did, in a sentence or two. */
export const crawlSummary = (crawl: NorthCXCrawl) => {
  const results = [
    crawl.created && `${crawl.created} new`,
    crawl.updated && `${crawl.updated} changed`,
    crawl.unchanged && `${crawl.unchanged} the same`,
    crawl.pruned && `${crawl.pruned} removed`,
  ].filter(Boolean);
  const skipped = Object.entries(crawl.skipped);
  return [
    `${STATES[crawl.state] ?? crawl.state}. ${countOf(crawl.fetched, 'page')} read${results.length > 0 ? `: ${results.join(', ')}` : ''}.`,
    skipped.length > 0 && `Skipped: ${skipped.map(([reason, n]) => `${n} ${reason}`).join(', ')}.`,
    crawl.message && `${crawl.message}.`,
  ]
    .filter(Boolean)
    .join(' ');
};
