import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const site = path.join(root, 'apps/site');
const html = readFileSync(path.join(site, 'index.html'), 'utf8');
const links = [...html.matchAll(/\b(?:href|src|poster)="([^"]+)"/g)].map(([, link]) => link);
const repository = 'https://github.com/VenkataAnilKumar/NorthCX-AI';
const headingId = (heading: string) =>
  heading
    .toLowerCase()
    .replaceAll(/[^\w\- ]/g, '')
    .replaceAll(' ', '-');

describe('landing page', () => {
  it('loads only its own files, by a path that works under /NorthCX-AI/', () => {
    const files = links.filter((link) => !/^(?:#|https:)/.test(link));

    expect(files).toContain('demo.mp4');
    expect(files.filter((file) => !existsSync(path.join(site, file)))).toEqual([]);
    expect(files.filter((file) => file.startsWith('/'))).toEqual([]);
    expect(existsSync(path.join(site, 'share.png'))).toBe(true);
  });

  it('links to parts of itself that exist', () => {
    const parts = links.filter((link) => link.startsWith('#')).map((link) => link.slice(1));

    expect(parts.filter((id) => !html.includes(`id="${id}"`))).toEqual([]);
  });

  it('links only to this repository, and to documents and headings it has', () => {
    const outside = links.filter((link) => link.startsWith('https:'));

    expect(outside.filter((link) => !link.startsWith(repository))).toEqual([]);

    for (const link of outside.filter((item) => item.includes('/blob/main/'))) {
      const [file, heading] = link.slice(`${repository}/blob/main/`.length).split('#');
      const text = readFileSync(path.join(root, file), 'utf8');
      if (heading)
        expect([...text.matchAll(/^#+ (.+)$/gm)].map(([, title]) => headingId(title))).toContain(
          heading,
        );
    }
  });

  it('calls its example businesses examples, and names ready-made agents that exist', () => {
    const library = path.join(root, 'apps/agent-server/northcx/template_library');
    const titles = readdirSync(library)
      .filter((file) => file.endsWith('.yaml'))
      .map((file) => /^title: "?([^"\n]+)/m.exec(readFileSync(path.join(library, file), 'utf8'))?.[1]);
    const named = [...html.matchAll(/Ready-made agent “([^”]+)”/g)].map(([, title]) => title);

    expect(named).toHaveLength(3);
    expect(named.filter((title) => !titles.includes(title))).toEqual([]);
    expect(html).toContain('Invented examples, not customers of ours.');
  });

  it('shows the figures the documents give', () => {
    const models = readFileSync(
      path.join(root, 'apps/agent-server/docs/model-providers.md'),
      'utf8',
    );
    const { version } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));

    expect(html).toContain('34 of 34');
    expect(models).toContain('34 refunds over the limit. All 34 waited for a person');
    expect(html).toContain('46 of 48');
    expect(models).toContain('46 of 48 passed');
    expect(html).toContain(`Version ${version}, not released yet`);
  });
});
