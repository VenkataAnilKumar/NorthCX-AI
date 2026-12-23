import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { viteWebsiteIcons } from './websiteIcons';

const ui = path.dirname(createRequire(import.meta.url).resolve('@lobehub/ui'));
const error = vi.fn((message: string) => {
  throw new Error(message);
});
const transform = (id: string, code: string) =>
  (viteWebsiteIcons().transform as any).call({ error }, code, id)?.code as string | undefined;

describe('viteWebsiteIcons', () => {
  it.each(['Favicon/utils.mjs', 'mdx/mdxComponents/Citation/PopoverPanel.mjs'])(
    'removes the request from the installed %s',
    (file) => {
      const id = path.join(ui, file);
      const code = readFileSync(id, 'utf8');

      expect(code).toContain('duckduckgo');
      expect(transform(id, code)).not.toContain('duckduckgo');
    },
  );

  it('stops the build when the library no longer has the line it replaces', () => {
    expect(() => transform(path.join(ui, 'Favicon/utils.mjs'), 'export {}')).toThrow(
      'no longer contains',
    );
  });

  it('leaves other files alone', () => {
    expect(transform('/app/src/Favicon/utils.mjs', 'x')).toBeUndefined();
  });
});
