import type { MentionCategory, MentionCategoryId } from './MentionMenu/types';

/** Entries per group in the menu before the user types. */
export const DEFAULT_MENTION_GROUP_LIMIT = 3;
/** Entries per group once the user filters by a keyword. */
export const SEARCH_MENTION_GROUP_LIMIT = 8;

/** The agent sections (private / workspace) share one budget, filled in section order. */
const GROUP_OF: Partial<Record<MentionCategoryId, 'agent' | 'skill'>> = {
  'agent': 'agent',
  'agent-private': 'agent',
  'agent-workspace': 'agent',
  'skill': 'skill',
};

export const limitMentionGroups = (
  categories: MentionCategory[],
  limit: number,
): MentionCategory[] => {
  const remaining = { agent: limit, skill: limit };

  return categories
    .map((category) => {
      const group = GROUP_OF[category.id];
      if (!group) return category;

      const items = category.items.slice(0, Math.max(remaining[group], 0));
      remaining[group] -= items.length;
      return { ...category, items };
    })
    .filter((category) => category.items.length > 0);
};
