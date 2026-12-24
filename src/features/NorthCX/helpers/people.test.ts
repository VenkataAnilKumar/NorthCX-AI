import { readFileSync } from 'node:fs';

import type { NorthCXAccessKey } from '@northcx/types';
import { describe, expect, it } from 'vitest';

import { keyStanding, madeBy, nameProblem, roleName, ROLES } from './people';

const NOW = 1_800_000_000;
const DAY = 86_400;
const key = (change: Partial<NorthCXAccessKey>): NorthCXAccessKey => ({
  active: true,
  agents: null,
  createdAt: NOW,
  createdBy: 'cli',
  environments: null,
  expiresAt: null,
  id: 'k1',
  lastUsedAt: null,
  mine: false,
  name: 'Ana Ruiz',
  revokedAt: null,
  revokedBy: null,
  role: 'admin',
  ...change,
});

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

describe('nameProblem', () => {
  it('accepts what the agent server accepts', () => {
    for (const name of ['Ana Ruiz', 'ana.ruiz@shop-1', ' Ben_2 '])
      expect(nameProblem(name, [])).toBeUndefined();
  });

  it('refuses letters and signs the audit log cannot hold', () => {
    for (const name of ['Zoë', 'Ana (night)', 'Ana\nBen'])
      expect(nameProblem(name, [])).toContain('A to Z');
  });

  it('refuses the name of a key that works, in any case, but not of a removed one', () => {
    expect(nameProblem('ana ruiz', [key({})])).toContain('already a key');
    expect(nameProblem('Ana Ruiz', [key({ active: false, revokedAt: NOW })])).toBeUndefined();
  });
});

describe('keyStanding', () => {
  it('speaks up only when there is something to know', () => {
    expect(keyStanding(key({}), NOW)).toBeUndefined();
    expect(keyStanding(key({ expiresAt: NOW + 90 * DAY }), NOW)).toBeUndefined();
    expect(keyStanding(key({ expiresAt: NOW + 3 * DAY }), NOW)).toBe('Ends in 3 days');
    expect(keyStanding(key({ expiresAt: NOW + 60 }), NOW)).toBe('Ends in 1 day');
  });

  it('tells a removed key from one that ran out', () => {
    expect(keyStanding(key({ active: false, expiresAt: NOW - 1 }), NOW)).toBe('Ended');
    expect(keyStanding(key({ active: false, expiresAt: NOW - 1, revokedAt: NOW }), NOW)).toBe(
      'Removed',
    );
  });
});

describe('madeBy', () => {
  it('puts the names the server uses for itself in words', () => {
    expect(madeBy('cli')).toBe('someone at the server’s command line');
    expect(madeBy('Ana Ruiz')).toBe('Ana Ruiz');
  });
});
