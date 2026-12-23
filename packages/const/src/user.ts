import type { UserPreference } from '@northcx/types';

export const CURRENT_ONBOARDING_VERSION = 2;

export const DEFAULT_PREFERENCE: UserPreference = {
  guide: {
    moveSettingsToAvatar: true,
    topic: true,
  },
  lab: {
    enableAgentGraphConfig: false,
    enableOAuthApps: false,
  },
  projectTopicGroupMode: 'byAgent',
  topicGroupMode: 'byTime',
  topicIncludeCompleted: false,
  topicShowRunningTime: true,
  topicSortBy: 'updatedAt',
  useCmdEnterToSend: false,
};
