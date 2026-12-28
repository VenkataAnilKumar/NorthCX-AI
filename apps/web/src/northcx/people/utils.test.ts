import type { NorthCXAccessKey, NorthCXPerson } from '@northcx/types';
import { describe, expect, it } from 'vitest';

import {
  keysCalled,
  keyStanding,
  nameProblem,
  PERSON_ROLES,
  personStanding,
  sortPeople,
} from './utils';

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

const person = (change: Partial<NorthCXPerson>): NorthCXPerson => ({
  askedAt: NOW,
  email: 'ana@example.com',
  emailConfirmed: true,
  id: 'p1',
  lastUsedAt: null,
  mine: false,
  name: 'Ana Ruiz',
  removedAt: null,
  removedBy: null,
  role: 'reviewer',
  roleAt: NOW,
  roleBy: 'Ben',
  state: 'active',
  ...change,
});

describe('people', () => {
  it('puts who waits first and who left last, each by name', () => {
    const people = [
      person({ name: 'Cy' }),
      person({ name: 'Ana', state: 'removed' }),
      person({ name: 'Zoë', state: 'waiting' }),
      person({ name: 'Ben' }),
    ];
    expect(sortPeople(people).map(({ name }) => name)).toEqual(['Zoë', 'Ben', 'Cy', 'Ana']);
  });

  it('says where each one stands', () => {
    expect(personStanding(person({ mine: true }))).toBe('Reviewer · You');
    expect(personStanding(person({ role: null, state: 'waiting' }))).toBe('Waits for a role');
    expect(personStanding(person({ state: 'removed' }))).toBe('Removed');
  });

  it('offers a person no role that is for programs', () => {
    expect(PERSON_ROLES.map(({ value }) => value).sort()).toEqual([
      'admin',
      'auditor',
      'developer',
      'release_manager',
      'reviewer',
      'viewer',
    ]);
  });

  it('finds a key of the same name that still works', () => {
    expect(keysCalled('Ana ruiz', [key({})])).toBe(true);
    expect(keysCalled('Ana Ruiz', [key({ active: false })])).toBe(false);
  });
});
