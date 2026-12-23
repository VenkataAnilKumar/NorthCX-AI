import type {
  NorthCXGroupChatConfig,
  NorthCXGroupFullConfig,
  NorthCXGroupMetaConfig,
} from '@northcx/types';

export const DEFAULT_CHAT_GROUP_CHAT_CONFIG: NorthCXGroupChatConfig = {
  allowDM: true,
  openingMessage: '',
  openingQuestions: [],
  revealDM: false,
  systemPrompt: '',
};

export const DEFAULT_CHAT_GROUP_META_CONFIG: NorthCXGroupMetaConfig = {
  description: '',
  title: '',
};

export const DEFAULT_CHAT_GROUP_CONFIG: NorthCXGroupFullConfig = {
  chat: DEFAULT_CHAT_GROUP_CHAT_CONFIG,
  meta: DEFAULT_CHAT_GROUP_META_CONFIG,
};
