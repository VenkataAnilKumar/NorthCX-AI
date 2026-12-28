import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { workbenchShellHtml } from '../plugins/vite/workbenchDevShell';

const root = path.resolve(import.meta.dirname, '..');

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const target = path.join(dir, entry);

    if (statSync(target).isDirectory()) return walk(target);

    return target.endsWith('.ts') && !target.endsWith('.test.ts') ? [target] : [];
  });

const devTemplates = walk(path.join(root, 'apps/web/src/libs/spaHtml'))
  .flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/fetchViteDevTemplate\('(\/[^']+\.html)'\)/g)].map(
      (match) => match[1]!,
    ),
  )
  .sort();

const entrySrc = (html: string) =>
  html.match(/<script type="module" src="([^"]+)"><\/script>/)?.[1];

// Vite falls back to the main `index.html` for a page it does not have, so a typo or a forgotten
// file opens the main app at the other page's address instead of failing, and only in development.
describe('start pages the app server asks Vite for in development', () => {
  it('finds every named page', () => {
    expect(devTemplates).toEqual(['/index.auth.html', '/index.workbench.html']);
  });

  it.each(['index.html', 'index.auth.html', 'index.mobile.html'])(
    '%s loads an entry that exists',
    (page) => {
      const web = path.join(root, 'apps/web');
      const entry = entrySrc(readFileSync(path.join(web, page), 'utf8'));

      expect(entry).toMatch(/^\/src\/spa\/entry\./);
      expect(existsSync(path.join(web, entry!))).toBe(true);
    },
  );

  it("gives the workbench its own page and entry, not the main app's", () => {
    const html = workbenchShellHtml(root);
    const entry = entrySrc(html)!;

    expect(entry).toBe(`/@fs${path.join(root, 'apps/workbench/src/entry.tsx')}`);
    expect(existsSync(entry.replace('/@fs', ''))).toBe(true);
    expect(html.replace(entry, '/src/entry.tsx')).toBe(
      readFileSync(path.join(root, 'apps/workbench/index.html'), 'utf8'),
    );
  });
});
