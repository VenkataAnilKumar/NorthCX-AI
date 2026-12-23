import { BRANDING_REVIEW_SCRIPT_URL } from '@northcx/business-const';
import { normalizeSiteOrigin, type SiteOriginError } from '@northcx/utils/siteOrigin';

const SITE_WAKE_PARAM = 'ncx-site';

const HTML_ATTRIBUTE_ESCAPES: Record<string, string> = {
  '"': '&quot;',
  '&': '&amp;',
  "'": '&#39;',
  '<': '&lt;',
  '>': '&gt;',
};

const escapeAttribute = (value: string) =>
  value.replaceAll(/["&'<>]/g, (char) => HTML_ATTRIBUTE_ESCAPES[char]);

export const siteSnippet = (siteId: string, server: string) =>
  `<script src="${BRANDING_REVIEW_SCRIPT_URL}" data-site="${escapeAttribute(siteId)}" data-server="${escapeAttribute(server)}"></script>`;

/**
 * Opens a site with the toolbar activated in site mode. A site only stores
 * origins (paths, queries and hashes are rejected), so this always targets the
 * origin root. The embedded snippet names the site; an acceptance activation
 * link would drop the site scope and leave review rounds unable to start.
 */
export const reviewLink = (origins: string[], acceptanceId?: null | string) => {
  const origin = origins.find((item) => !item.includes('://*.'));
  if (!origin || !acceptanceId) return null;

  // Origins are normalized on write, so this only keeps a drifted row out of a
  // rendered href instead of crashing the card.
  try {
    const url = new URL(origin);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    url.search = `?${SITE_WAKE_PARAM}`;
    return url.toString();
  } catch {
    return null;
  }
};

export const checkOrigins = (origins: string[]): (SiteOriginError | undefined)[] =>
  origins.map((origin) => {
    if (!origin.trim()) return undefined;
    const result = normalizeSiteOrigin(origin);
    return result.ok ? undefined : result.reason;
  });

const SERVER_ORIGIN_ERROR = /^invalidOrigin:(\d+):(\w+)$/;

export const originErrorFromServer = (error: unknown) => {
  const match = error instanceof Error ? SERVER_ORIGIN_ERROR.exec(error.message) : null;
  return match ? { index: Number(match[1]), reason: match[2] as SiteOriginError } : undefined;
};
