// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { isPersonSession } from './personSession';

describe('isPersonSession', () => {
  it.each([
    ['a browser session', {}, true],
    [
      'the NorthCX desktop app',
      { oidcAuth: { sub: 'u' }, oidcClientId: 'northcx-desktop' },
      true,
    ],
    ['the Lobot mobile app', { oidcAuth: { sub: 'u' }, oidcClientId: 'lobot-mobile' }, true],
    ['the lh CLI login', { oidcAuth: { sub: 'u' }, oidcClientId: 'northcx-cli' }, false],
    ['an API key', { apiKeyScopes: ['*'] }, false],
    [
      "a run's token, whatever client it names",
      { oidcAuth: { purpose: 'hetero-operation', sub: 'u' }, oidcClientId: 'northcx-desktop' },
      false,
    ],
  ])('%s → %s', (_, ctx, expected) => {
    expect(isPersonSession(ctx)).toBe(expected);
  });
});
