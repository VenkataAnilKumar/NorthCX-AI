import { createReplicaState, type ReplicaState } from '@/libs/replica';

import type { SandboxEntitlement, SandboxInstanceDirectory } from './projection';

export interface SandboxState {
  /** `sandboxEntitlementMap[SANDBOX_SCOPE_ENTRY]`: the active workspace's answer. */
  sandboxEntitlementMap: Record<string, SandboxEntitlement>;
  sandboxEntitlementReplica: ReplicaState<SandboxEntitlement>;
  /** `sandboxInstanceDirectoryMap[instanceId]`: where a bound instance's files live. */
  sandboxInstanceDirectoryMap: Record<string, SandboxInstanceDirectory>;
  sandboxInstanceDirectoryReplica: ReplicaState<SandboxInstanceDirectory>;
}

export const initialState: SandboxState = {
  sandboxEntitlementMap: {},
  sandboxEntitlementReplica: createReplicaState(),
  sandboxInstanceDirectoryMap: {},
  sandboxInstanceDirectoryReplica: createReplicaState(),
};
