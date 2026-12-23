import type { NorthCXConversationFilter } from '@lobechat/types';

import { lambdaClient } from '@/libs/trpc/client';

class NorthCXClientService {
  agents = () => lambdaClient.northcx.agents.query();
  approvals = () => lambdaClient.northcx.approvals.query();
  conversation = (sessionId: string) => lambdaClient.northcx.conversation.query({ sessionId });
  conversations = (filter: NorthCXConversationFilter) =>
    lambdaClient.northcx.conversations.query(filter);
  decide = (id: string, approved: boolean, note?: string) =>
    lambdaClient.northcx.decide.mutate({ approved, id, note });
  handoffs = () => lambdaClient.northcx.handoffs.query();
  overview = () => lambdaClient.northcx.overview.query();
  reply = (id: string, text: string) => lambdaClient.northcx.reply.mutate({ id, text });
  resolve = (id: string, note: string, returnToAgent: boolean) =>
    lambdaClient.northcx.resolve.mutate({ id, note, returnToAgent });
  tag = (sessionId: string, tag: string, on: boolean) =>
    lambdaClient.northcx.tag.mutate({ on, sessionId, tag });
  status = () => lambdaClient.northcx.status.query();

  connect = (key: string) => lambdaClient.northcx.connect.mutate({ key });

  /** Lets the assistant use the same connection as tools. */
  syncTools = (connectorId: string) => lambdaClient.connector.syncTools.mutate({ id: connectorId });
}

export const northcxService = new NorthCXClientService();
