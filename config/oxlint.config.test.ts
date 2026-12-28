import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

const repoRoot = path.resolve(import.meta.dirname, '..');
const outside = mkdtempSync(path.join(tmpdir(), 'oxlint-config-'));

afterAll(() => rmSync(outside, { force: true, recursive: true }));

const lint = (file: string, source: string) => {
  mkdirSync(path.join(outside, path.dirname(file)), { recursive: true });
  writeFileSync(path.join(outside, file), source);

  const { stdout } = spawnSync(
    path.join(repoRoot, 'node_modules/.bin/oxlint'),
    ['-c', path.join(repoRoot, 'config/oxlint.config.mts'), '--format', 'json', file],
    { cwd: outside, encoding: 'utf8' },
  );
  return (JSON.parse(stdout).diagnostics as { message: string }[]).map((d) => d.message).join('\n');
};

// These rules name folders of the repository. When the settings moved, a pattern that no longer
// matched turned its rule off without an error.
describe('lint rules for one folder, with the settings in another', () => {
  it.each(['apps/web/src/northcx', 'apps/server/src/northcx'])(
    'keeps the tabs in %s apart',
    (tabs) => {
      const source = "export { thing } from '../policies/api';\n";

      expect(lint(`${tabs}/inbox/api.ts`, source)).toContain(
        'A NorthCX tab uses only its own folder',
      );
      expect(lint(`${tabs}/inbox/own.ts`, "export { thing } from './api';\n")).not.toContain(
        'A NorthCX tab',
      );
    },
  );
});
