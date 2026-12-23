import type { BuiltinIntervention } from '@northcx/types';

import { MemoryApiName } from '../../types';

/**
 * Memory Intervention Components Registry
 *
 * Intervention components display when human approval is required before tool execution.
 */
export const MemoryInterventions: Record<string, BuiltinIntervention> = {};
