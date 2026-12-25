import { ENABLE_BUSINESS_FEATURES } from '@northcx/business-const';
import { useCallback } from 'react';

import { useActiveWorkspaceId } from '@/business/client/hooks/useActiveWorkspaceId';
import { useSandboxDriveEntitlement } from '@/hooks/useSandboxDriveEntitlement';
import { useUserStore } from '@/store/user';
import { userProfileSelectors } from '@/store/user/selectors';

import { rememberSandboxSelection } from './rememberedSandboxDirectory';
import { setPrefersTemporarySandbox } from './temporarySandboxPreference';
import {
  hasLegacyDriveBinding,
  isPersistentSelection,
  type SandboxSelection,
  useSandboxPlacement,
} from './useSandboxPlacement';

/**
 * Whether the plan includes a drive, asked whenever the cloud sandbox's options
 * could be shown — before the sandbox is picked, not only once it runs there.
 *
 * - `hidden` — no drive service in this deployment (self-hosted);
 * - `loading` — not known yet: a pick still moves the conversation as asked;
 * - `upgrade` — no drive on this plan; the drive option leads to one;
 * - `ready` — entitled.
 */
export type SandboxDriveFolderPick = Pick<SandboxSelection, 'drive' | 'workingDirectory'>;

export type SandboxDriveStatus = 'hidden' | 'legacy' | 'loading' | 'ready' | 'upgrade';

/**
 * The cloud sandbox's one option — whether it keeps its files on the drive,
 * and in which folder — read and written from one place. The
 * execution-environment menu offers it under its 云端沙箱 row; new
 * conversations are seeded by `SandboxStorageSection`, which this hook leaves
 * alone.
 *
 * `topicId` is the conversation the caller belongs to; `null` means it has no
 * topic yet.
 */
export const useSandboxOptions = (
  agentId: string,
  { enabled, topicId: scopeTopicId }: { enabled: boolean; topicId: string | null },
) => {
  const shouldAsk = ENABLE_BUSINESS_FEATURES && enabled;
  const { entitled: hasDrive, migration } = useSandboxDriveEntitlement(shouldAsk);
  let driveStatus: SandboxDriveStatus = 'hidden';
  if (shouldAsk) {
    if (migration) driveStatus = migration.drives.length ? 'legacy' : 'hidden';
    else if (hasDrive === undefined) driveStatus = 'loading';
    else driveStatus = hasDrive ? 'ready' : 'upgrade';
  }
  const { selection, setSelection, topicId } = useSandboxPlacement(agentId, scopeTopicId);
  const workspaceId = useActiveWorkspaceId();
  const userId = useUserStore(userProfileSelectors.userId);

  // Every pick that lands is remembered for the next conversation; a failed
  // save is not.
  const pick = useCallback(
    async (next: SandboxSelection) => {
      await setSelection(next);
      rememberSandboxSelection({ userId, workspaceId }, agentId, next);
    },
    [agentId, setSelection, userId, workspaceId],
  );

  // Storage is picked under the cloud sandbox's row: a temporary sandbox, or a
  // folder of the drive. The pick is also where the agent's new conversations start.
  const toTemporary = useCallback(async () => {
    await pick({});
    setPrefersTemporarySandbox({ userId, workspaceId }, agentId, true);
  }, [agentId, pick, userId, workspaceId]);

  const pickFolder = useCallback(
    async (folder: SandboxDriveFolderPick) => {
      await pick({
        ...(folder.drive && { drive: folder.drive }),
        workingDirectory: folder.workingDirectory,
      });
      setPrefersTemporarySandbox({ userId, workspaceId }, agentId, false);
    },
    [agentId, pick, userId, workspaceId],
  );

  const legacyPlacement =
    !!topicId && hasLegacyDriveBinding(selection, migration?.drives, workspaceId);
  const entitled = driveStatus === 'ready';
  // While the entitlement loads, the placement the conversation already has
  // is still what it runs on — said as such rather than as temporary.
  const onDrive =
    (!!legacyPlacement && !migration?.readOnly) ||
    ((driveStatus === 'ready' || driveStatus === 'loading') && isPersistentSelection(selection));

  return {
    driveStatus,
    legacyPlacement: !!legacyPlacement,
    entitled,
    onDrive,
    pick,
    pickFolder,
    selection,
    toTemporary,
    topicId,
    workspaceId,
  };
};
