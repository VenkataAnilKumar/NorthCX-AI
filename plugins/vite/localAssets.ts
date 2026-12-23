import { cp } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

import type { Plugin } from 'vite';

const require = createRequire(import.meta.url);
const PDFJS = path.dirname(require.resolve('pdfjs-dist/package.json'));
// The copy `@lobehub/ui` typesets with, so the stylesheet always matches its markup.
const KATEX = path.dirname(
  createRequire(require.resolve('@lobehub/ui')).resolve('katex/dist/katex.min.css'),
);

const COPIES = {
  'katex/fonts': path.join(KATEX, 'fonts'),
  'katex/katex.min.css': path.join(KATEX, 'katex.min.css'),
  'pdfjs/cmaps': path.join(PDFJS, 'cmaps'),
  'pdfjs/standard_fonts': path.join(PDFJS, 'standard_fonts'),
};

/**
 * Copies what PDF.js and KaTeX load on demand to `<publicDir>`, so opening a PDF or showing a
 * formula asks no server but this one.
 */
export const viteLocalAssets = (): Plugin => {
  let publicDir: string;
  return {
    async buildStart() {
      if (!publicDir) return;
      await Promise.all(
        Object.entries(COPIES).map(([to, from]) =>
          cp(from, path.join(publicDir, to), { recursive: true }),
        ),
      );
    },
    configResolved(config) {
      publicDir = config.publicDir;
    },
    name: 'northcx-local-assets',
  };
};
