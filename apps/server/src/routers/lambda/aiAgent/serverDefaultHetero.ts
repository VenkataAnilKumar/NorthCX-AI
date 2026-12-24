import type { ServerDefaultHeterogeneousAgentType } from '@northcx/heterogeneous-agents';

import { router } from '@/libs/trpc/lambda';

import { aiAgentBaseProcedure } from './procedures';

interface ServerDefaultHeterogeneousCapability {
  agents: ServerDefaultHeterogeneousAgentType[];
  enabled: boolean;
  models?: Record<ServerDefaultHeterogeneousAgentType, { model: string }[]>;
  reason?: 'disabled' | 'invalidConfiguration';
}

/**
 * Whether coding agents may run on this server's own models. They reached them over the REST API,
 * which NorthCX does not have, so they always use their own account or key.
 */
export const serverDefaultHeteroRouter = router({
  getServerDefaultHeterogeneousCapability: aiAgentBaseProcedure.query(
    (): ServerDefaultHeterogeneousCapability => ({ agents: [], enabled: false, reason: 'disabled' }),
  ),
});
