import type { ConversationMode, NorthCXAgentChatConfig } from '@northcx/types';

import type { TopicModel } from '@/database/models/topic';
import type { NorthCXDatabase } from '@/database/type';

export const preferredConversationMode = (_params?: {
  canManage?: boolean;
  chatConfig?: NorthCXAgentChatConfig | null;
  memberMode?: boolean;
}): ConversationMode => 'agent';

export const userTurnConversationMode = async (input: {
  chatConfig?: NorthCXAgentChatConfig;
  db: NorthCXDatabase;
  threadId?: string | null;
  topicId: string;
  topicModel: Pick<TopicModel, 'findById' | 'resolveConversationMode'>;
  userId: string;
  workspaceId?: string;
}): Promise<ConversationMode> => {
  if (!input.threadId) return 'agent';
  const topic = await input.topicModel.findById(input.topicId);
  if (!topic) throw new Error('Host topic is unavailable');
  if (topic.metadata?.conversationMode === 'agent') return 'agent';
  return input.topicModel.resolveConversationMode(input.topicId, 'agent');
};

export const withUserTurnConversationMode = async <T extends object>(
  metadata: T,
  input: Parameters<typeof userTurnConversationMode>[0],
) => ({ ...metadata, conversationMode: await userTurnConversationMode(input) });
