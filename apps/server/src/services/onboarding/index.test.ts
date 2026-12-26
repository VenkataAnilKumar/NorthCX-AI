// @vitest-environment node
import { CURRENT_ONBOARDING_VERSION } from '@northcx/const';
import { merge } from '@northcx/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AgentModel } from '@/database/models/agent';
import { TopicModel } from '@/database/models/topic';
import { UserModel } from '@/database/models/user';

import { OnboardingService } from './index';

const AGENT_ONBOARDING_VERSION = 1;

vi.mock('@/database/models/agent', () => ({
  AgentModel: vi.fn(),
}));

vi.mock('@/database/models/topic', () => ({
  TopicModel: vi.fn(),
}));

vi.mock('@/database/models/user', () => ({
  UserModel: vi.fn(),
}));

describe('OnboardingService', () => {
  const userId = 'user-1';

  let mockAgentModel: {
    getBuiltinAgent: ReturnType<typeof vi.fn>;
  };
  let mockDb: any;
  let mockTopicModel: {
    findOwnTopicById: ReturnType<typeof vi.fn>;
    updateMetadata: ReturnType<typeof vi.fn>;
  };
  let persistedUserState: any;
  let persistedTopics: Record<string, any>;
  let mockUserModel: {
    getUserState: ReturnType<typeof vi.fn>;
    updateUser: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    persistedUserState = {
      agentOnboarding: {
        version: CURRENT_ONBOARDING_VERSION,
      },
      fullName: undefined,
      interests: undefined,
      settings: { general: {} },
    };
    persistedTopics = {};

    mockDb = {
      transaction: vi.fn(),
    };

    mockUserModel = {
      getUserState: vi.fn(async () => persistedUserState),
      updateUser: vi.fn(async (patch) => {
        if ('agentOnboarding' in patch) {
          persistedUserState = {
            ...persistedUserState,
            ...patch,
            agentOnboarding: patch.agentOnboarding,
          };

          return;
        }

        persistedUserState = merge(persistedUserState, patch);
      }),
    };
    mockTopicModel = {
      findOwnTopicById: vi.fn(async (id: string) => {
        const topic = persistedTopics[id];
        // Mirror the real predicate: creator-facing lookup hides share-visitor topics.
        if (!topic || topic.senderId) return undefined;
        return topic;
      }),
      // Mirrors TopicModel.updateMetadata's shallow + nested onboardingSession merge.
      updateMetadata: vi.fn(async (id: string, metadata: any) => {
        const existing = persistedTopics[id] ?? { id, metadata: undefined };
        const nextTopic = {
          ...existing,
          metadata: {
            ...existing.metadata,
            ...metadata,
            ...(metadata.onboardingSession && {
              onboardingSession: {
                ...existing.metadata?.onboardingSession,
                ...metadata.onboardingSession,
              },
            }),
          },
        };

        persistedTopics[id] = nextTopic;

        return [nextTopic];
      }),
    };
    mockAgentModel = {
      getBuiltinAgent: vi.fn(async () => ({ id: 'inbox-agent-1' })),
    };

    vi.mocked(AgentModel).mockImplementation(function () {
      return mockAgentModel as any;
    });
    vi.mocked(UserModel).mockImplementation(function () {
      return mockUserModel as any;
    });
    vi.mocked(TopicModel).mockImplementation(function () {
      return mockTopicModel as any;
    });
  });

  it('saves the welcome step the user reached', async () => {
    persistedUserState.onboarding = { currentStep: 3, version: CURRENT_ONBOARDING_VERSION };

    const service = new OnboardingService(mockDb, userId);
    await service.updateOnboarding({ currentStep: 4, version: CURRENT_ONBOARDING_VERSION });

    expect(persistedUserState.onboarding).toEqual({
      currentStep: 4,
      version: CURRENT_ONBOARDING_VERSION,
    });
  });

  it('keeps the metadata onboarding topic on web-onboarding instead of polluting inbox when finishing', async () => {
    persistedUserState.agentOnboarding = {
      activeTopicId: 'topic-1',
      version: CURRENT_ONBOARDING_VERSION,
    };
    persistedTopics['topic-1'] = {
      agentId: 'web-onboarding-agent',
      id: 'topic-1',
      metadata: {
        onboardingSession: {
          lastActiveAt: '2026-04-16T00:00:00.000Z',
          startedAt: '2026-04-16T00:00:00.000Z',
          version: CURRENT_ONBOARDING_VERSION,
        },
      },
    };

    const service = new OnboardingService(mockDb as any, userId);
    const result = await service.finishOnboarding();

    expect(result.success).toBe(true);
    expect(result.agentId).toBe('inbox-agent-1');
    expect(result.topicId).toBe('topic-1');
    expect(mockDb.transaction).not.toHaveBeenCalled();
    expect(persistedTopics['topic-1']?.agentId).toBe('web-onboarding-agent');
    expect(persistedTopics['topic-1']?.metadata?.onboardingSession).toEqual({
      finishedAt: result.finishedAt,
      lastActiveAt: result.finishedAt,
      startedAt: '2026-04-16T00:00:00.000Z',
      version: AGENT_ONBOARDING_VERSION,
    });
    expect(persistedUserState.agentOnboarding.finishedAt).toBe(result.finishedAt);
    expect(persistedUserState.onboarding.finishedAt).toBe(result.finishedAt);
  });

  it('is idempotent when finishOnboarding is called after completion', async () => {
    persistedUserState.agentOnboarding = {
      activeTopicId: 'topic-1',
      finishedAt: '2026-03-24T00:00:00.000Z',
      version: CURRENT_ONBOARDING_VERSION,
    };
    persistedTopics['topic-1'] = { agentId: 'web-onboarding-agent', id: 'topic-1', metadata: {} };

    const service = new OnboardingService(mockDb as any, userId);
    const result = await service.finishOnboarding();

    expect(result).toEqual({
      agentId: 'inbox-agent-1',
      content: 'Agent onboarding already completed.',
      finishedAt: '2026-03-24T00:00:00.000Z',
      success: true,
      topicId: 'topic-1',
    });
    expect(mockDb.transaction).not.toHaveBeenCalled();
    expect(persistedTopics['topic-1']?.agentId).toBe('web-onboarding-agent');
  });

  it('does not touch a visitor topic pointed at by activeTopicId', async () => {
    // Regression: if `activeTopicId` ever points at a share-visitor topic
    // (creator's userId but non-null senderId), finishing onboarding must NOT
    // modify its metadata or re-parent it.
    const visitorTopicId = 'visitor-topic';
    persistedUserState.agentOnboarding = {
      activeTopicId: visitorTopicId,
      version: CURRENT_ONBOARDING_VERSION,
    };
    persistedTopics[visitorTopicId] = {
      agentId: 'shared-agent-1',
      id: visitorTopicId,
      metadata: {},
      senderId: 'visitor-user-1',
    };

    const service = new OnboardingService(mockDb, userId);
    const result = await service.finishOnboarding();

    expect(result.success).toBe(true);
    expect(mockDb.transaction).not.toHaveBeenCalled();
    expect(mockTopicModel.updateMetadata).not.toHaveBeenCalled();
    expect(persistedTopics[visitorTopicId]?.agentId).toBe('shared-agent-1');
    expect(persistedTopics[visitorTopicId]?.metadata).toEqual({});
  });
});
