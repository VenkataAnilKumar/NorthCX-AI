import type { NorthCXAccessKey, NorthCXPerson } from '@northcx/types';

import { roleName, ROLES } from '@/northcx/shared/roles';

/** What a person can be. The other roles are for programs. */
export const PERSON_ROLES = Object.entries(ROLES)
  .filter(([, { machine }]) => !machine)
  .map(([value, { name: label }]) => ({ label, value }));

const ORDER: Record<NorthCXPerson['state'], number> = { waiting: 0, active: 1, removed: 2 };

/** Who waits for an answer comes first, and who left comes last. */
export const sortPeople = (people: NorthCXPerson[]) =>
  people.toSorted((a, b) => ORDER[a.state] - ORDER[b.state] || a.name.localeCompare(b.name));

/** The line under a name in the list. */
export const personStanding = ({ mine, role, state }: NorthCXPerson) => {
  if (state === 'waiting') return 'Waits for a role';
  if (state === 'removed') return 'Removed';
  return `${roleName(role ?? '')}${mine ? ' · You' : ''}`;
};

/** Whether a key of the same name still works. Removing the person does not end it. */
export const keysCalled = (name: string, keys: NorthCXAccessKey[]) =>
  keys.some((key) => key.active && key.name.toLowerCase() === name.toLowerCase());

/** How long a new key works. */
export const LIFETIMES = [
  { label: 'It never ends', value: 'never' },
  { label: '30 days', value: '30' },
  { label: '90 days', value: '90' },
  { label: '1 year', value: '365' },
];

const NAME = /^[\w .@-]+$/;

/** Why NorthCX would refuse the name, so that people read it before they send the form. */
export const nameProblem = (name: string, keys: NorthCXAccessKey[]) => {
  const wanted = name.trim();
  if (!wanted) return undefined;
  // `\w` is A to Z, 0 to 9 and _, as on the server: the name goes into the audit log.
  if (!NAME.test(wanted)) return 'Use the letters A to Z, digits, spaces and . _ @ - only.';
  if (keys.some((key) => key.active && key.name.toLowerCase() === wanted.toLowerCase()))
    return 'There is already a key with this name. Remove that one first, or choose another name.';
  return undefined;
};

const DAY = 86_400;

/** The line under a name in the list. */
export const keyStanding = (
  { active, expiresAt, revokedAt }: Pick<NorthCXAccessKey, 'active' | 'expiresAt' | 'revokedAt'>,
  now = Date.now() / 1000,
) => {
  if (revokedAt !== null) return 'Removed';
  if (!active) return 'Ended';
  if (expiresAt === null) return undefined;
  const days = Math.ceil((expiresAt - now) / DAY);
  return days <= 14 ? `Ends in ${days} ${days === 1 ? 'day' : 'days'}` : undefined;
};
