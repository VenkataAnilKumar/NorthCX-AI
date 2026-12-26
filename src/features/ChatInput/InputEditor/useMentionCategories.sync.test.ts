import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useMentionCategories, useMentionSourceSync } from './useMentionCategories';

const mocks = vi.hoisted(() => ({
  useFetchAgentDocumentSkills: vi.fn(),
  useFetchAgentSkills: vi.fn(),
  useFetchOwnedSkillList: vi.fn(),
}));

vi.mock('@/store/tool', () => ({
  useToolStore: (selector: (s: object) => unknown) =>
    selector({
      agentDocumentSkillsMap: {},
      useFetchAgentDocumentSkills: mocks.useFetchAgentDocumentSkills,
      useFetchAgentSkills: mocks.useFetchAgentSkills,
    }),
}));
vi.mock('@/store/agentOwnedSkill', () => ({
  agentOwnedSkillActions: { useFetchSkillList: mocks.useFetchOwnedSkillList },
  agentOwnedSkillSelectors: { getSkillList: () => () => undefined },
  useAgentOwnedSkillStore: (selector: (s: object) => unknown) => selector({}),
}));
vi.mock('@/store/home', () => ({ useHomeStore: () => [] }));
vi.mock('@/store/global', async () => {
  const { create } = await import('zustand');
  return { useGlobalStore: create(() => ({})) };
});
vi.mock('@/store/global/selectors', () => ({
  systemStatusSelectors: { topicPageSize: () => 20 },
}));
vi.mock('@/store/global/helpers', () => ({
  globalHelpers: {
    getCurrentLanguage: () => 'en-US',
  },
}));
vi.mock('@/store/chat', () => ({ useChatStore: () => [] }));
vi.mock('@/store/chat/selectors', () => ({
  topicSelectors: { displayTopicsForSidebar: () => () => [] },
}));
vi.mock('../hooks/useAgentId', () => ({ useAgentId: () => 'agt_1' }));
vi.mock('../store', () => ({
  useChatInputStore: (selector: (s: { mentionItems?: unknown }) => unknown) => selector({}),
}));
vi.mock('./ActionTag/useInstalledSkillsAndTools', () => ({
  useInstalledSkillsAndTools: () => [],
}));

describe('mention sources', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('builds the menu without subscribing the editor to the syncs', () => {
    // Regression: the sync hooks re-rendered the whole editor on every
    // fetch-lifecycle flip while the conversation first opened.
    renderHook(() => useMentionCategories());

    expect(mocks.useFetchAgentSkills).not.toHaveBeenCalled();
    expect(mocks.useFetchAgentDocumentSkills).not.toHaveBeenCalled();
    expect(mocks.useFetchOwnedSkillList).not.toHaveBeenCalled();
  });

  it('fetches nothing until the mention menu first opens', () => {
    // Mentions are rare; a conversation that never opens the menu must not
    // pay for the skill fetches (or their re-renders).
    const { rerender } = renderHook(({ enabled }) => useMentionSourceSync(enabled), {
      initialProps: { enabled: false },
    });

    expect(mocks.useFetchAgentSkills).toHaveBeenLastCalledWith(false);
    expect(mocks.useFetchAgentDocumentSkills).toHaveBeenLastCalledWith(undefined);
    expect(mocks.useFetchOwnedSkillList).toHaveBeenLastCalledWith(undefined);

    rerender({ enabled: true });

    expect(mocks.useFetchAgentSkills).toHaveBeenLastCalledWith(true);
    // The agent's own skills: legacy document bundles and registry skills.
    expect(mocks.useFetchAgentDocumentSkills).toHaveBeenLastCalledWith('agt_1');
    expect(mocks.useFetchOwnedSkillList).toHaveBeenLastCalledWith('agt_1');
  });
});
