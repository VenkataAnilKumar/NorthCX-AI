import type { ConversationMode } from '@northcx/types';

import type { ResolveRunAgentConfigDeps } from './resolveRunAgentConfig';

export const agentDefaultConversationMode = async (
  _deps?: Pick<ResolveRunAgentConfigDeps, 'db' | 'userId' | 'workspaceId'>,
  _agentId?: string,
): Promise<ConversationMode> => 'agent';
