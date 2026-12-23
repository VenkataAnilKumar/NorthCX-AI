import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { resolveServerRoot } from './serverRoot';

describe('resolveServerRoot', () => {
  it('defaults to the repository that holds the server sources', () => {
    expect(resolveServerRoot({}, '/repo/northcx')).toBe('/repo/northcx');
  });

  it('uses NORTHCX_SERVER_ROOT, resolved against the working directory, when a host app sets it', () => {
    expect(resolveServerRoot({ NORTHCX_SERVER_ROOT: '/srv/app' }, '/repo/northcx')).toBe(
      '/srv/app',
    );
    expect(resolveServerRoot({ NORTHCX_SERVER_ROOT: '.' }, '/repo/northcx')).toBe(
      path.resolve('.'),
    );
  });
});
