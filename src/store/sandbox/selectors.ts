import type { SandboxState } from './initialState';
import { SANDBOX_SCOPE_ENTRY, type SandboxEntitlement } from './projection';

/** The active workspace's entitlement, or `undefined` before its first paint. */
const entitlement = (s: SandboxState): SandboxEntitlement | undefined =>
  s.sandboxEntitlementMap[SANDBOX_SCOPE_ENTRY];

/**
 * A bound instance's directory: a string once known, `null` when the instance
 * is gone, `undefined` while unknown.
 */
const instanceDirectory =
  (instanceId?: string | null) =>
  (s: SandboxState): string | null | undefined =>
    instanceId ? s.sandboxInstanceDirectoryMap[instanceId]?.workingDirectory : undefined;

export const sandboxSelectors = {
  entitlement,
  instanceDirectory,
};
