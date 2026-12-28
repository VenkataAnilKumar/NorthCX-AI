import { describe, expect, it } from 'vitest';

import type { MentionCategory, MentionCategoryId } from './MentionMenu/types';
import { limitMentionGroups } from './mentionMenuSections';

const category = (id: MentionCategoryId, count: number): MentionCategory => ({
  icon: null,
  id,
  items: Array.from({ length: count }, (_, i) => ({ key: `${id}-${i}`, label: `${id} ${i}` })),
  label: id,
});

const keysById = (categories: MentionCategory[]) =>
  Object.fromEntries(categories.map((c) => [c.id, c.items.map((item) => item.key)]));

describe('limitMentionGroups', () => {
  it('shares one budget across the agent sections and caps skills', () => {
    const result = limitMentionGroups(
      [
        category('agent-private', 1),
        category('agent-workspace', 5),
        category('topic', 6),
        category('skill', 5),
        category('tool', 4),
      ],
      3,
    );

    expect(keysById(result)).toEqual({
      'agent-private': ['agent-private-0'],
      'agent-workspace': ['agent-workspace-0', 'agent-workspace-1'],
      'skill': ['skill-0', 'skill-1', 'skill-2'],
      'tool': ['tool-0', 'tool-1', 'tool-2', 'tool-3'],
      'topic': ['topic-0', 'topic-1', 'topic-2', 'topic-3', 'topic-4', 'topic-5'],
    });
  });

  it('drops a section the budget never reached instead of rendering it empty', () => {
    const result = limitMentionGroups(
      [category('agent-private', 3), category('agent-workspace', 2)],
      3,
    );

    expect(result.map((c) => c.id)).toEqual(['agent-private']);
  });
});
