/**
 * Agents saved before the NorthCX gallery may still store the URL of one of the sixteen upstream
 * character pictures. Those files live on LobeHub's servers, so each is shown as a local tile.
 */
const LEGACY_PERSONA = /^https:\/\/chat-cloud\.lobeobjects\.space\/dc\/ops-assets\/([\da-f]{8})/;

const TILE_BY_HASH: Record<string, string> = {
  '060291e3': 'orders',
  '16dd03b2': 'compliance',
  '1f905a9d': 'support',
  '29a341b3': 'accounts',
  '3e72dc19': 'refunds',
  '6740bc9a': 'research',
  '6c69dcfa': 'refunds',
  '6ec33a8a': 'research',
  '76503f23': 'onboarding',
  '887f1fa5': 'support',
  '91d99e04': 'accounts',
  '99d6ed60': 'bookings',
  '9f544d27': 'compliance',
  'd2c5ccc8': 'onboarding',
  'ed5fa7ed': 'orders',
  'fde19dbb': 'bookings',
};

/** The local tile standing in for an upstream character picture; any other avatar unchanged. */
export const replaceLegacyPersona = <T>(avatar: T): T | string => {
  if (typeof avatar !== 'string') return avatar;
  const hash = LEGACY_PERSONA.exec(avatar)?.[1];

  return hash ? `/avatars/agents/${TILE_BY_HASH[hash] ?? 'support'}.png` : avatar;
};
