import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { madeBy, roleName, ROLES } from './roles';

describe('roles', () => {
  it('offers only roles the agent server has', () => {
    const source = readFileSync('apps/agent-server/northcx/access.py', 'utf8');
    const roles = source.slice(source.indexOf('ROLES:'), source.indexOf('INTERNAL_ROLES:'));

    for (const role of Object.keys(ROLES)) expect(roles).toContain(`"${role}": frozenset(`);
  });

  it('still names a role it does not know', () => {
    expect(roleName('release_manager')).toBe('Release manager');
    expect(roleName('night_shift')).toBe('Night shift');
  });
});

describe('madeBy', () => {
  it('puts the names the server uses for itself in words', () => {
    expect(madeBy('cli')).toBe('someone at the server’s command line');
    expect(madeBy('Ana Ruiz')).toBe('Ana Ruiz');
  });
});
