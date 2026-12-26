import { BUILTIN_AGENT_SLUGS } from '@northcx/builtin-agents';
import { CURRENT_ONBOARDING_VERSION } from '@northcx/const';
import type { UserAgentOnboarding, UserOnboarding } from '@northcx/types';
import { MAX_ONBOARDING_STEPS } from '@northcx/types';

import { AgentModel } from '@/database/models/agent';
import { TopicModel } from '@/database/models/topic';
import { UserModel } from '@/database/models/user';
import type { NorthCXDatabase } from '@/database/type';
import { KeyVaultsGateKeeper } from '@/server/modules/KeyVaultsEncrypt';

const AGENT_ONBOARDING_VERSION = 1;

export class OnboardingService {
  private readonly agentModel: AgentModel;
  private cachedInboxAgentId?: string;
  private readonly topicModel: TopicModel;
  private readonly userId: string;
  private readonly userModel: UserModel;

  constructor(
    private readonly db: NorthCXDatabase,
    userId: string,
  ) {
    this.userId = userId;
    this.agentModel = new AgentModel(db, userId);
    this.topicModel = new TopicModel(db, userId);
    this.userModel = new UserModel(db, userId);
  }

  getInboxAgentId = async (): Promise<string> => {
    if (this.cachedInboxAgentId) return this.cachedInboxAgentId;

    const inboxAgent = await this.agentModel.getBuiltinAgent(BUILTIN_AGENT_SLUGS.inbox);

    if (!inboxAgent?.id) {
      throw new Error('Inbox agent not found');
    }

    this.cachedInboxAgentId = inboxAgent.id;

    return inboxAgent.id;
  };

  /** Keeps only the persisted fields; anything else in the stored JSON is dropped on the next save. */
  private ensureState = (state?: UserAgentOnboarding): UserAgentOnboarding => {
    if (!state || (state.version ?? 0) < AGENT_ONBOARDING_VERSION) {
      return { version: AGENT_ONBOARDING_VERSION };
    }

    return {
      ...(state.activeTopicId && { activeTopicId: state.activeTopicId }),
      ...(state.finishedAt && { finishedAt: state.finishedAt }),
      version: state.version,
    };
  };

  private getUserState = async () => {
    return this.userModel.getUserState(KeyVaultsGateKeeper.getUserKeyVaults);
  };

  finishOnboarding = async () => {
    const state = this.ensureState((await this.getUserState()).agentOnboarding);
    const inboxAgentId = await this.getInboxAgentId();

    if (state.finishedAt) {
      return {
        agentId: inboxAgentId,
        content: 'Agent onboarding already completed.',
        finishedAt: state.finishedAt,
        success: true,
        topicId: state.activeTopicId,
      };
    }

    const finishedAt = new Date().toISOString();

    await this.userModel.updateUser({
      agentOnboarding: {
        ...state,
        finishedAt,
        version: AGENT_ONBOARDING_VERSION,
      },
      onboarding: {
        currentStep: MAX_ONBOARDING_STEPS,
        finishedAt,
        version: CURRENT_ONBOARDING_VERSION,
      },
    });

    if (state.activeTopicId) {
      const topic = await this.topicModel.findOwnTopicById(state.activeTopicId);
      if (topic) {
        await this.topicModel.updateMetadata(topic.id, {
          onboardingSession: {
            finishedAt,
            lastActiveAt: finishedAt,
            startedAt: topic.metadata?.onboardingSession?.startedAt ?? finishedAt,
            version: AGENT_ONBOARDING_VERSION,
          },
        });
      }
    }

    return {
      agentId: inboxAgentId,
      content: 'Agent onboarding completed successfully.',
      finishedAt,
      success: true,
      topicId: state.activeTopicId,
    };
  };

  /** Saves the step the user reached in the welcome screens. */
  updateOnboarding = async (input: UserOnboarding) =>
    this.userModel.updateUser({ onboarding: input });
}
