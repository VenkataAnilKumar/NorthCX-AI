import { genCdnUrl } from '@lobehub/ui';

interface CdnAsset {
  path: string;
  pkg: string;
  version?: string;
}

const EMOJI_PATH = /([\da-f]+(?:-[\da-f]+)*)\.\w+$/;

/**
 * `@lobehub/ui` draws an emoji as a picture downloaded from a public npm mirror. Draw it with the
 * reader's own emoji font instead, and serve the formula stylesheet from this app (see
 * `plugins/vite/localAssets.ts`), so neither calls another host. Other assets keep their usual
 * address.
 */
export const createPictureCdn =
  (proxy?: 'unpkg') =>
  ({ path, pkg, version }: CdnAsset): string => {
    if (pkg === 'katex') return `/katex/${path.replace(/^dist\//, '')}`;

    const code = pkg.startsWith('@lobehub/fluent-emoji') && EMOJI_PATH.exec(path)?.[1];
    if (!code) return genCdnUrl({ path, pkg, proxy, version });

    const emoji = String.fromCodePoint(...code.split('-').map((part) => Number.parseInt(part, 16)));

    return `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text x="50" y="54" font-size="82" text-anchor="middle" dominant-baseline="central">${emoji}</text></svg>`,
    )}`;
  };
