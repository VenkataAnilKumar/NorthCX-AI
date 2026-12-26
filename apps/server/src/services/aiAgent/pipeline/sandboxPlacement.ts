import type { ChatTopicMetadata, InitialTopicMetadata } from '@northcx/types';

import { getSandboxStorageAccess } from '@/business/server/sandboxStorageAccess';

/**
 * The cloud-sandbox placement a first send carries onto the topic it creates —
 * a folder on one of the workspace's drives — without the keys it does not
 * set, so an unset one never lands on the row as an explicit blank.
 */
export const pickSandboxPlacement = (
  metadata?: Pick<
    InitialTopicMetadata,
    'sandboxDrive' | 'sandboxInstanceId' | 'sandboxWorkingDirectory'
  >,
) => ({
  ...(metadata?.sandboxDrive && { sandboxDrive: metadata.sandboxDrive }),
  ...(metadata?.sandboxInstanceId && { sandboxInstanceId: metadata.sandboxInstanceId }),
  ...(metadata?.sandboxWorkingDirectory && {
    sandboxWorkingDirectory: metadata.sandboxWorkingDirectory,
  }),
});

/**
 * A new topic's metadata without a saved-storage placement the caller may no
 * longer use: the conversation then starts in a temporary sandbox.
 */
export const dropRetiredSandboxPlacement = (
  userId: string,
  metadata: ChatTopicMetadata | undefined,
): ChatTopicMetadata | undefined => {
  if (!metadata) return;
  const { sandboxDrive, sandboxInstanceId, sandboxWorkingDirectory, ...rest } = metadata;
  if (!sandboxDrive && !sandboxInstanceId && sandboxWorkingDirectory === undefined) return metadata;
  if (!getSandboxStorageAccess('', userId)) return metadata;
  return Object.keys(rest).length > 0 ? rest : undefined;
};
