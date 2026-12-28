/** Ready-made agent tiles, one per common customer-service job. The files live in `public/`. */
export const CHIEF_AGENT_ARTWORKS = (
  [
    'support',
    'refunds',
    'orders',
    'bookings',
    'accounts',
    'research',
    'onboarding',
    'compliance',
  ] as const
).map((id) => ({ avatar: `/avatars/agents/${id}.png`, id }));

export type ChiefAgentArtwork = (typeof CHIEF_AGENT_ARTWORKS)[number];
