import type { NorthCXConversationFilter } from '@northcx/types';

import { OUTCOMES } from '@/northcx/shared/outcomes';

export const DEFAULT_DAYS = 30;

/** The search a page address stands for. */
export const filterFrom = (params: URLSearchParams): NorthCXConversationFilter => {
  const days = Number(params.get('days'));
  const outcome = params.get('outcome') ?? '';
  return {
    agentId: params.get('agent') || undefined,
    days: days >= 1 && days <= 365 ? Math.floor(days) : DEFAULT_DAYS,
    q: params.get('q')?.trim() || undefined,
    tag: params.get('tag') || undefined,
    ...(Object.hasOwn(OUTCOMES, outcome) && OUTCOMES[outcome as keyof typeof OUTCOMES].filter),
  };
};
