import type { AgentStreamEvent } from '@northcx/agent-gateway-client';
import type { NorthCXDatabase } from '@northcx/database';

/**
 * Follows the questions a run asks into the conversation it answers. Best-effort: the run's own
 * topic keeps working whatever happens here. The default does nothing.
 */
export const mirrorInterventionsToChannel = async (
  _db: NorthCXDatabase,
  _params: { events: AgentStreamEvent[]; operationId: string; topicId: string },
): Promise<void> => {};
