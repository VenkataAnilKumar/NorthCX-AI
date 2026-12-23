import type { NorthCXDatabase } from '@northcx/database';

/**
 * Bounded recovery of collaboration channel work, invoked by the runtime recovery sweep. The
 * default has nothing to recover.
 */
export const recoverChannels = async (_db: NorthCXDatabase): Promise<void> => {};
