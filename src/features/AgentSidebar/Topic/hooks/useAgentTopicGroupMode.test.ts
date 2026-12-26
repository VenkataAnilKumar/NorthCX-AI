/**
 * @vitest-environment happy-dom
 */
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAgentTopicGroupMode } from './useAgentTopicGroupMode';

const preferenceMock = vi.hoisted(() => ({
  globalMode: 'byTime' as string,
  updateAgentChatConfig: vi.fn(),
}));
const agentMock = vi.hoisted(() => ({ agentMode: undefined as string | undefined }));

vi.mock('@/store/user', () => ({
  useUserStore: (selector: (state: unknown) => unknown) => selector({}),
}));

vi.mock('@/store/user/selectors', () => ({
  preferenceSelectors: {
    topicGroupMode: () => preferenceMock.globalMode,
  },
}));

vi.mock('@/store/agent', () => ({
  useAgentStore: (selector: (state: unknown) => unknown) =>
    selector({ updateAgentChatConfig: preferenceMock.updateAgentChatConfig }),
}));

vi.mock('@/store/agent/selectors', () => ({
  agentSelectors: {
    currentAgentConfig: () => ({ chatConfig: { topicGroupMode: agentMock.agentMode } }),
    currentAgentHeterogeneousProviderType: () => undefined,
  },
}));

describe('useAgentTopicGroupMode', () => {
  beforeEach(() => {
    preferenceMock.globalMode = 'byTime';
    preferenceMock.updateAgentChatConfig.mockClear();
    agentMock.agentMode = undefined;
  });

  it('saves a pick to the open agent', async () => {
    const { result } = renderHook(() => useAgentTopicGroupMode());
    await result.current.updateTopicGroupMode('byStatus');

    expect(preferenceMock.updateAgentChatConfig).toHaveBeenCalledWith({
      topicGroupMode: 'byStatus',
    });
  });

  it("keeps byProject in an agent's own sidebar", () => {
    agentMock.agentMode = 'byProject';

    const { result } = renderHook(() => useAgentTopicGroupMode());

    expect(result.current.topicGroupMode).toBe('byProject');
  });
});
