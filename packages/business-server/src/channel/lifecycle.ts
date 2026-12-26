import type { NorthCXDatabase } from '@northcx/database';

export interface AgentDirectChannelParams {
  /** The Agent its creator just made. */
  agentId: string;
  db: NorthCXDatabase;
  userId: string;
  workspaceId?: string;
}

/**
 * Opens the conversation a person has with an Agent they just created. Best-effort: a failure is
 * reported and never fails the creation. The default does nothing.
 */
export const createAgentDirectChannel = async (
  _params: AgentDirectChannelParams,
): Promise<void> => {};
