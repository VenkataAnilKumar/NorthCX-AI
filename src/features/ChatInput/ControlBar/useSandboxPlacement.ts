import debug from 'debug';
import { useCallback, useSyncExternalStore } from 'react';

import { useChatStore } from '@/store/chat';
import {
  getPendingSandboxSelection,
  setPendingSandboxSelection,
  subscribePendingSandboxSelection,
} from '@/store/chat/pendingSandboxSelection';
import { topicSelectors } from '@/store/chat/selectors';

const log = debug('northcx-client:sandbox:placement');

/**
 * Where a conversation's cloud sandbox works. Nothing chosen is a temporary
 * sandbox; choosing a folder IS the choice to keep files:
 *
 * - `workingDirectory` — a folder on the drive, relative to its root (`.` is
 *   the root itself);
 * - `instanceId` — a folder an old conversation was bound to by id. Read so it
 *   still shows where it runs; never written, and any new pick clears it.
 *
 * In a workspace, `drive` says which drive the folder is on — the public one
 * every member shares, or the member's personal one — and absent means public.
 */
export interface SandboxSelection {
  drive?: 'personal' | 'public';
  instanceId?: string;
  workingDirectory?: string;
}

/** Whether a selection keeps anything — a folder, or one bound by id. */
export const isPersistentSelection = (selection: SandboxSelection) =>
  !!selection.instanceId || selection.workingDirectory !== undefined;

export const hasLegacyDriveBinding = (
  selection: SandboxSelection,
  drives: readonly ('personal' | 'public')[] | undefined,
  workspaceId?: string | null,
) =>
  !!drives?.length &&
  isPersistentSelection(selection) &&
  (!!selection.instanceId ||
    drives.includes(selection.drive ?? (workspaceId ? 'public' : 'personal')));

/**
 * What the current conversation's cloud sandbox keeps, read and written from
 * one place — the composer's chip and the working panel's file tree must see
 * the same state, or a pick in one would not move the other.
 *
 * Before a topic exists the choice is buffered by agent and carried by the
 * first send; see `pendingSandboxSelection`.
 *
 * `scopeTopicId` is the conversation the caller belongs to; `null` means it has
 * no topic yet. Omitted, it follows the global active topic.
 */
export const useSandboxPlacement = (agentId: string, scopeTopicId?: string | null) => {
  const activeTopicId = useChatStore((s) => s.activeTopicId);
  const topicId = scopeTopicId === undefined ? activeTopicId : scopeTopicId;
  const topicMetadata = useChatStore((s) =>
    topicId ? topicSelectors.getTopicById(topicId)(s)?.metadata : undefined,
  );
  // A conversation no loaded list holds, opened from a link say, is read by
  // id, or the chip would show a temporary sandbox while it works in a folder.
  const isUnlisted = useChatStore((s) => !!topicId && !topicSelectors.getTopicById(topicId)(s));
  useChatStore((s) => s.useFetchTopicDetail)(isUnlisted ? topicId : undefined);
  const refreshTopicDetail = useChatStore((s) => s.refreshTopicDetail);
  const topicInstanceId = topicMetadata?.sandboxInstanceId;
  const topicWorkingDirectory = topicMetadata?.sandboxWorkingDirectory;
  const topicDrive = topicMetadata?.sandboxDrive;
  const updateTopicMetadata = useChatStore((s) => s.updateTopicMetadata);
  // The pending value lives outside React, so this subscribes to it the way a
  // store would be subscribed to. Every component using this hook re-renders
  // on a write, not just the one that wrote.
  const pending = useSyncExternalStore(subscribePendingSandboxSelection, () =>
    getPendingSandboxSelection(agentId),
  );

  const selection: SandboxSelection = topicId
    ? {
        drive: topicDrive,
        instanceId: topicInstanceId,
        workingDirectory: topicWorkingDirectory,
      }
    : (pending ?? {});

  const setSelection = useCallback(
    async (next: SandboxSelection) => {
      if (!topicId) {
        setPendingSandboxSelection(agentId, next);
        return;
      }

      // Written whole, every field every time: a stale half left behind would
      // come back the moment the other was cleared. A folder bound
      // by id is only ever carried forward as it was, never chosen anew.
      await updateTopicMetadata(topicId, {
        sandboxDrive: isPersistentSelection(next) ? next.drive : undefined,
        sandboxInstanceId: next.instanceId,
        sandboxWorkingDirectory: next.instanceId ? undefined : next.workingDirectory,
      });
      // Written straight to the server when no list holds the topic; read it
      // back so the pick shows rather than looking ignored until a reload.
      // The save itself has landed by now; a failed read-back only delays
      // the chip showing it, and must not make the pick look failed.
      if (isUnlisted) {
        try {
          await refreshTopicDetail(topicId, true);
        } catch (error) {
          log('Failed to read back topic %s after a sandbox pick: %O', topicId, error);
        }
      }
    },
    [agentId, isUnlisted, refreshTopicDetail, topicId, updateTopicMetadata],
  );

  return { selection, setSelection, topicId: topicId ?? undefined };
};
