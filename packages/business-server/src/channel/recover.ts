import type { LobeChatDatabase } from '@northcx/database';

/**
 * Bounded recovery of collaboration channel work, invoked by the runtime recovery sweep. The
 * default has nothing to recover.
 */
export const recoverChannels = async (_db: LobeChatDatabase): Promise<void> => {};
