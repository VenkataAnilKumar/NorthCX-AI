/**
 * Keeps the two allowlists of the StyleX lint rules (`oxlint.mjs`) accurate:
 * legacyFiles.json (emotion style imports) and plainCssImporters.json (plain stylesheets).
 * They only shrink. After you migrate or delete a listed file, run:
 *
 *   bun run stylex:prune
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import legacyImports from './legacyImports.json';

const repoRoot = path.resolve(import.meta.dirname, '../..');
const legacyFilesPath = path.join(import.meta.dirname, 'legacyFiles.json');
const plainCssImportersPath = path.join(import.meta.dirname, 'plainCssImporters.json');

const readList = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as string[];
export const readLegacyFiles = () => readList(legacyFilesPath);
export const readPlainCssImporters = () => readList(plainCssImportersPath);

/** The @lobehub/ui style exports in a file that new code must not use. */
export const findLegacyImports = (source: string) => {
  const names = new Set<string>();
  for (const match of source.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']@lobehub\/ui["']/g)) {
    for (const spec of match[1].split(',')) {
      const name = spec
        .trim()
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)[0];
      if (legacyImports.includes(name)) names.add(name);
    }
  }
  return [...names].sort();
};

const PLAIN_CSS_IMPORT =
  /^import\s+(?:[^'"]+\s+from\s+)?["'](?:\.{1,2}|@)\/(?:[^"']*\/)?[^/"']+(?<!\.module)\.css(?:\?[^"']*)?["']/m;

export const importsPlainCss = (source: string) => PLAIN_CSS_IMPORT.test(source);

const stillMatches = (file: string, matches: (source: string) => boolean) => {
  const absolute = path.join(repoRoot, file);
  return existsSync(absolute) && matches(readFileSync(absolute, 'utf8'));
};

/** Listed files that no longer need their exemption, or no longer exist. */
export const findStaleLegacyFiles = () =>
  readLegacyFiles().filter((file) => !stillMatches(file, (s) => findLegacyImports(s).length > 0));
export const findStalePlainCssImporters = () =>
  readPlainCssImporters().filter((file) => !stillMatches(file, importsPlainCss));

const prune = (listPath: string, stale: string[]) => {
  const kept = readList(listPath).filter((file) => !stale.includes(file));
  writeFileSync(listPath, `${JSON.stringify(kept, null, 2)}\n`);
  console.log(`${path.basename(listPath)}: removed ${stale.length}, ${kept.length} left`);
};

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  prune(legacyFilesPath, findStaleLegacyFiles());
  prune(plainCssImportersPath, findStalePlainCssImporters());
  // The lists are checked in formatted.
  spawnSync('bunx', ['prettier', '--write', legacyFilesPath, plainCssImportersPath]);
}
