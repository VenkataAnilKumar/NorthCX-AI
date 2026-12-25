import type { NorthCXTestRequest } from '@northcx/types';

import { lambdaClient } from './client';

export const sharedApi = {
  agents: () => lambdaClient.northcx.agents.query(),
  approvals: () => lambdaClient.northcx.approvals.query(),
  conversation: (sessionId: string) => lambdaClient.northcx.conversation.query({ sessionId }),
  drafts: () => lambdaClient.northcx.drafts.query(),
  handoffs: () => lambdaClient.northcx.handoffs.query(),
  reply: (id: string, text: string) => lambdaClient.northcx.reply.mutate({ id, text }),
  status: () => lambdaClient.northcx.status.query(),
  automations: () => lambdaClient.northcx.automations.query(),
  runTests: (request: NorthCXTestRequest) => lambdaClient.northcx.runTests.mutate(request),
  tests: () => lambdaClient.northcx.tests.query(),
  connect: (key: string) => lambdaClient.northcx.connect.mutate({ key }),
  /** Lets the assistant use the same connection as tools. */
  syncTools: (connectorId: string) => lambdaClient.connector.syncTools.mutate({ id: connectorId }),
};
