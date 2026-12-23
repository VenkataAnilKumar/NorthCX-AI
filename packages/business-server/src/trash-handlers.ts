import type { TrashResourceType } from '@northcx/types';

import type { TrashHandler } from '@/server/services/trash/handlers/types';

/**
 * Recycle-bin handlers for resource kinds registered alongside the built-in ones. The default adds
 * none.
 */
export const businessTrashHandlers: Partial<Record<TrashResourceType, TrashHandler>> = {};
