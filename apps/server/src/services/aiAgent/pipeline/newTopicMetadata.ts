import type { TopicOpenedBy } from '@northcx/types';

import type { TopicModel } from '@/database/models/topic';

import type { InternalExecAgentParams } from '../types';
import { pickSandboxPlacement } from './sandboxPlacement';

export interface NewTopicMetadataInput {
  appContext?: InternalExecAgentParams['appContext'];
  cronJobId?: string;
  /** The bound device was chosen explicitly for this conversation, not auto-picked. */
  deviceBindingPinned?: boolean;
  editingAgentId?: string;
  /** The topic this one was opened from (a sub-topic); see `resolveTopicOpenedBy`. */
  openedBy?: TopicOpenedBy;
  taskId?: string;
  topicBoundDeviceId?: string;
  webhookThread?: InternalExecAgentParams['webhookThread'];
}

/**
 * Metadata a NEW topic is written with: cronJobId, taskId, the
 * generic webhook thread, bound device, and any client-supplied initial metadata (e.g. repos selected before
 * the first message). Returns undefined when there is nothing to record.
 *
 * Deliberately untyped: `taskId` is a durable key the topic schema type does
 * not declare, so the caller merges the result into `ChatTopicMetadata`.
 */
export const buildNewTopicMetadata = ({
  appContext,
  cronJobId,
  deviceBindingPinned,
  editingAgentId,
  openedBy,
  taskId,
  topicBoundDeviceId,
  webhookThread,
}: NewTopicMetadataInput) => {
  const initialTopicMeta = appContext?.initialTopicMetadata;
  // Builder conversations are owned by a builtin builder agent and get no
  // `groupId` / `sessionId` (those columns mark the target's own chat), so
  // without this the row keeps no trace of what it was configuring. The
  // association exists only at run time: a topic written without it can
  // never be attributed afterwards, which is why it is stamped even though
  // nothing filters on it yet.
  const { editingGroupId } = appContext ?? {};
  if (
    !cronJobId &&
    !taskId &&
    !topicBoundDeviceId &&
    !initialTopicMeta &&
    !editingGroupId &&
    !editingAgentId &&
    !openedBy &&
    !webhookThread
  )
    return;

  return {
    boundDeviceId: topicBoundDeviceId,
    cronJobId: cronJobId || undefined,
    ...(deviceBindingPinned && { deviceBindingPinned }),
    ...(editingAgentId && { editingAgentId }),
    ...(editingGroupId && { editingGroupId }),
    ...(openedBy && { openedBy }),
    taskId,
    ...(webhookThread && { webhook: webhookThread }),
    // Claude Code permission mode the composer chip showed.
    ...(initialTopicMeta?.heteroPermissionMode && {
      heteroPermissionMode: initialTopicMeta.heteroPermissionMode,
    }),
    // Codex Plan switch the composer showed: `false` is a choice too (never
    // `&&`-dropped), while absent keeps a topic that sends no mode at all.
    ...(typeof initialTopicMeta?.heteroPlanMode === 'boolean' && {
      heteroPlanMode: initialTopicMeta.heteroPlanMode,
    }),
    ...(initialTopicMeta?.repos && { repos: initialTopicMeta.repos }),
    ...pickSandboxPlacement(initialTopicMeta),
    ...(initialTopicMeta?.workingDirectory && {
      workingDirectory: initialTopicMeta.workingDirectory,
    }),
    ...(initialTopicMeta?.workingDirectoryConfig && {
      workingDirectoryConfig: initialTopicMeta.workingDirectoryConfig,
    }),
  };
};

/**
 * The `metadata.openedBy` link of a topic opened from `openerTopicId`. The
 * opener is read through the caller's own topic scope, so a stale, foreign or
 * mistyped id (an env var a long-lived shell kept) records no link rather than
 * failing a run that is otherwise valid.
 */
export const resolveTopicOpenedBy = async (
  topicModel: Pick<TopicModel, 'findById'>,
  openerTopicId: string | undefined,
): Promise<TopicOpenedBy | undefined> => {
  if (!openerTopicId) return;
  const opener = await topicModel.findById(openerTopicId).catch(() => undefined);
  if (!opener) return;

  return {
    agentId: opener.agentId ?? undefined,
    at: new Date().toISOString(),
    topicId: opener.id,
  };
};
