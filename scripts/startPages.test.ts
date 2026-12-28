import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const pages = readdirSync(path.join(root, 'apps')).flatMap((app) =>
  readdirSync(path.join(root, 'apps', app))
    .filter((file) => /^index.*\.html$/.test(file))
    .map((file) => `apps/${app}/${file}`),
);

describe('start-up pages', () => {
  it('finds the pages of the web app, the smaller apps and the landing page', () => {
    expect(pages).toHaveLength(6);
  });

  it('shows people with an old browser an English page', () => {
    const html = readFileSync(path.join(root, 'public/not-compatible.html'), 'utf8');

    expect(html).not.toMatch(/navigator\.language/);
  });

  it.each(pages)(
    '%s is English, left to right, whatever the browser or an old cookie asks for',
    (page) => {
      const html = readFileSync(path.join(root, page), 'utf8');

      expect(html).toContain('<html dir="ltr" lang="en-US">');
      expect(html).not.toMatch(/navigator\.language|NORTHCX_LOCALE|documentElement\.(dir|lang)/);
    },
  );
});
