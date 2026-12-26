import { defineReplica } from '@/libs/replica';
import type { sandboxStorageService } from '@/services/sandboxStorage';

type RawEntitlement = Awaited<ReturnType<typeof sandboxStorageService.getEntitlement>>;
type RawInstanceDetail = Awaited<ReturnType<typeof sandboxStorageService.getInstance>>;

/**
 * The cloud-sandbox reads the composer and the working panel's Files tab paint
 * from. Replicas, so a reload paints the last confirmed answer on the first
 * frames and the network only confirms it.
 *
 * Rows are partitioned by the cache scope (user + workspace), which is also the
 * dimension the server answers the entitlement from.
 */

/** The single entry of the scope-wide entitlement read. */
export const SANDBOX_SCOPE_ENTRY = 'current';
export type SandboxScopeEntry = typeof SANDBOX_SCOPE_ENTRY;

/**
 * `{ entitled, quotaBytes }`. Gates the composer's drive option; the
 * server still resolves the claim on every sandbox call, so a stale
 * answer only shapes what is shown until the revalidation lands.
 */
export interface SandboxEntitlement {
  entitled: boolean;
  migration?: RawEntitlement['migration'];
  quotaBytes: number | null;
}

export const toSandboxEntitlement = (raw: RawEntitlement): SandboxEntitlement => ({
  entitled: raw.entitled,
  ...(raw.migration && { migration: raw.migration }),
  quotaBytes: raw.quotaBytes ?? null,
});

/**
 * Where a bound instance's files live: all the working panel reads of it.
 * `workingDirectory: null` is the server's "this instance is gone" — a value the
 * panel settles on, never persisted.
 */
export interface SandboxInstanceDirectory {
  workingDirectory: string | null;
}

export const toInstanceDirectory = (instance: RawInstanceDetail): SandboxInstanceDirectory => ({
  workingDirectory: instance ? instance.workingDirectory : null,
});

export const sandboxEntitlementResource = defineReplica<SandboxScopeEntry, SandboxEntitlement>({
  key: (entry) => entry,
  name: 'sandboxEntitlement',
  storage: 'indexedDB',
  version: 1,
});

/** Instances a user binds conversations to; old ones fall out of storage only. */
const MAX_PERSISTED_INSTANCE_DIRECTORIES = 20;

export const sandboxInstanceDirectoryResource = defineReplica<string, SandboxInstanceDirectory>({
  key: (instanceId) => instanceId,
  name: 'sandboxInstanceDirectory',
  persist: { maxEntries: MAX_PERSISTED_INSTANCE_DIRECTORIES },
  storage: 'indexedDB',
  version: 1,
});
