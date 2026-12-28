import { build, type Plugin } from 'vite';
import { describe, expect, it } from 'vitest';

import { northcxIconImports } from './northcxIconImports';

const ENTRY_ID = '\0northcx-icon-imports-fixture.mjs';

const fixturePlugin: Plugin = {
  name: 'northcx-icon-imports-fixture',
  load(id) {
    if (id !== ENTRY_ID) return;

    return `
      import { getLobeIconCDN, MCP } from '@lobehub/icons';
      export { getLobeIconCDN, MCP };
    `;
  },
  resolveId(id) {
    if (id === 'virtual:northcx-icon-imports-fixture') return ENTRY_ID;
  },
};

describe('northcxIconImports', () => {
  it('keeps icon barrel dependencies out of transformed .mjs modules', async () => {
    const result = await build({
      build: {
        minify: false,
        rolldownOptions: {
          external: /^@lobehub\/icons\/es\//,
          input: 'virtual:northcx-icon-imports-fixture',
        },
        write: false,
      },
      configFile: false,
      logLevel: 'silent',
      plugins: [fixturePlugin, ...northcxIconImports()],
    });

    const outputs = Array.isArray(result) ? result : [result];
    const code = outputs
      .flatMap(({ output }) => output)
      .filter((item) => item.type === 'chunk')
      .map((item) => item.code)
      .join('\n');

    expect(code).toContain('@lobehub/icons/es/MCP/index.js');
    expect(code).toContain('@lobehub/icons/es/features/getLobeIconCDN/index.js');
    expect(code).not.toMatch(/from ["']@lobehub\/icons["']/);
  });
});
