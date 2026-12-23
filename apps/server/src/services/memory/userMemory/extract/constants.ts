import type { MemoryExtractionLayer } from '@northcx/memory-user-memory';

import { LayersEnum } from '@/types/userMemory';

export const LAYER_LABEL_MAP: Record<MemoryExtractionLayer, string> = {
  [LayersEnum.Activity]: 'activities',
  [LayersEnum.Context]: 'contexts',
  [LayersEnum.Identity]: 'identities',
  [LayersEnum.Preference]: 'preferences',
};
