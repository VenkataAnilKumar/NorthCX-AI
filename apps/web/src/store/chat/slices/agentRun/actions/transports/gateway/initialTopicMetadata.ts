import type { ChatTopicMetadata } from '@northcx/types';

/**
 * The metadata a NEW server topic is born with; `undefined` for an existing topic.
 *
 * Carries the caller-resolved topic metadata (e.g. the hetero cwd
 * `conversationLifecycle` resolved from the effective device + per-user legacy
 * slot) so the SERVER topic is born with it — the server can't read
 * client-local state, and without this a workspace hetero run's first send
 * would fall back to the device default cwd instead of the member's pick.
 */
export const resolveInitialTopicMetadata = (params: {
  /** Optimistic row metadata, else an isolated handoff topic's cwd. */
  callerTopicMetadata: ChatTopicMetadata | undefined;
  isCreateNewTopic: boolean;
}): ChatTopicMetadata | undefined => {
  const { callerTopicMetadata, isCreateNewTopic } = params;
  if (!isCreateNewTopic) return;

  const cwdTopicMetadata = callerTopicMetadata?.workingDirectory
    ? {
        repos: callerTopicMetadata.repos,
        workingDirectory: callerTopicMetadata.workingDirectory,
        workingDirectoryConfig: callerTopicMetadata.workingDirectoryConfig,
      }
    : undefined;

  // The Claude Code permission mode the new-topic chip showed: the server
  // starts the topic's first run in it.
  const permissionModeMetadata =
    callerTopicMetadata?.heteroPermissionMode ||
    typeof callerTopicMetadata?.heteroPlanMode === 'boolean'
      ? {
          ...(callerTopicMetadata.heteroPermissionMode && {
            heteroPermissionMode: callerTopicMetadata.heteroPermissionMode,
          }),
          // The Codex Plan switch the new-topic composer showed; `false` is a pick too.
          ...(typeof callerTopicMetadata.heteroPlanMode === 'boolean' && {
            heteroPlanMode: callerTopicMetadata.heteroPlanMode,
          }),
        }
      : undefined;

  return cwdTopicMetadata || permissionModeMetadata
    ? { ...cwdTopicMetadata, ...permissionModeMetadata }
    : undefined;
};
