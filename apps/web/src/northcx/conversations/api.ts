import type { NorthCXConversationFilter } from '@northcx/types';

import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  conversations: (filter: NorthCXConversationFilter) =>
    lambdaClient.northcx.conversations.query(filter),
  tag: (sessionId: string, tag: string, on: boolean) =>
    lambdaClient.northcx.tag.mutate({ on, sessionId, tag }),
  eraseConversation: (id: string) => lambdaClient.northcx.eraseConversation.mutate({ id }),
};
