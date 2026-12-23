import { existsSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { replaceLegacyPersona } from './legacyPersona';

const OPS = 'https://chat-cloud.lobeobjects.space/dc/ops-assets';

describe('replaceLegacyPersona', () => {
  it('shows a local tile that exists for a saved upstream character', () => {
    const tile = replaceLegacyPersona(
      `${OPS}/29a341b373683443f4a933026e1610357604e3e38e60f5a4c0acf44a6d851ab6.webp`,
    ) as string;

    expect(tile).toBe('/avatars/agents/accounts.png');
    expect(existsSync(path.resolve(import.meta.dirname, '../../../public', tile.slice(1)))).toBe(
      true,
    );
  });

  it('shows a tile for an upstream picture it does not list', () => {
    expect(replaceLegacyPersona(`${OPS}/0123456789abcdef.webp`)).toBe(
      '/avatars/agents/support.png',
    );
  });

  it('keeps every other avatar', () => {
    expect(replaceLegacyPersona('https://example.com/a.png')).toBe('https://example.com/a.png');
    expect(replaceLegacyPersona('agent-avatar:cat:green')).toBe('agent-avatar:cat:green');
    expect(replaceLegacyPersona(undefined)).toBeUndefined();
  });
});
