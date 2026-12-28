import type { Plugin } from 'vite';

/** Lucide's globe, as a picture: the citation popover only takes an address. */
const GLOBE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="#7d8b88" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>',
)}`;

const LOOKUP = '`https://icons.duckduckgo.com/ip3/${host}.ico`';

/** What each `@lobehub/ui` module uses instead. No address makes its Favicon draw a globe. */
const REPLACEMENTS: [file: string, value: string][] = [
  ['/Favicon/utils.mjs', 'void 0'],
  ['/Citation/PopoverPanel.mjs', JSON.stringify(GLOBE)],
];

/**
 * `@lobehub/ui` asks DuckDuckGo for the icon of every website a message links to, which tells
 * DuckDuckGo which sites those are. This shows a plain globe instead.
 */
export const viteWebsiteIcons = (): Plugin => ({
  enforce: 'pre',
  name: 'northcx-website-icons',
  transform(code, id) {
    const file = id.split('?')[0]!.replaceAll('\\', '/');
    if (!file.includes('/@lobehub/ui/es/')) return;
    const match = REPLACEMENTS.find(([suffix]) => file.endsWith(suffix));
    if (!match) return;
    // An update of the library that changes this line must not quietly bring the requests back.
    if (!code.includes(LOOKUP)) this.error(`${file} no longer contains ${LOOKUP}`);
    return { code: code.replaceAll(LOOKUP, () => match[1]), map: null };
  },
});
