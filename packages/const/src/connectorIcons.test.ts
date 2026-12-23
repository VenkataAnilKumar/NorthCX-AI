import { existsSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPOSIO_APP_TYPES } from './composio';
import { NORTHCX_SKILL_PROVIDERS } from './northcxSkill';

const PUBLIC_DIR = path.resolve(__dirname, '../../../public');

const urlIcons = [...COMPOSIO_APP_TYPES, ...NORTHCX_SKILL_PROVIDERS].flatMap(({ icon, label }) =>
  typeof icon === 'string' ? [{ icon, label }] : [],
);

describe('connector icons', () => {
  it.each(urlIcons)('serves the $label icon from this deployment', ({ icon }) => {
    expect(icon).toMatch(/^\/connector-icons\/[a-z]+\.svg$/);
    expect(existsSync(path.join(PUBLIC_DIR, icon))).toBe(true);
  });
});
