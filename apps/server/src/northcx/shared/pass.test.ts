// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

import { passFor } from './pass';

afterEach(() => vi.unstubAllEnvs());

describe('passFor', () => {
  it('signs as the agent server checks it', () => {
    vi.stubEnv('NORTHCX_APP_SECRET', 's'.repeat(40));
    // The same value is in apps/agent-server/tests/test_people.py.
    expect(passFor('user_Ab-1')).toBe(
      'ncxp_dXNlcl9BYi0x.swrbTERGFIU45mcztDZcFaDFLYR3g8HZtdDK7ZWeIec',
    );
  });

  it('gives nobody a pass without the shared secret', () => {
    vi.stubEnv('NORTHCX_APP_SECRET', '');
    expect(passFor('u1')).toBeUndefined();
  });

  it('refuses a secret that is too short', () => {
    vi.stubEnv('NORTHCX_APP_SECRET', 'YOUR_APP_SECRET');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => passFor('u1')).toThrow();
  });
});
