import { agentService } from '@/services/agent';
import { documentService } from '@/services/document';
import { taskService } from '@/services/task';
import type { AgentItem } from '@/types/agent';
import { isTrpcErrorCode } from '@/utils/trpcError';

import { clipDescription, type EntityPreview, type EntityPreviewParams } from './projection';

/** Read one linked entity and keep only what its preview paints. */
const readEntityPreview = async ({
  id,
  type,
}: EntityPreviewParams): Promise<EntityPreview | null> => {
  switch (type) {
    case 'agent': {
      // The agent row: its config plus the meta (description) the card shows.
      const agent = (await agentService.getAgentConfigById(id)) as Partial<AgentItem> | null;
      if (!agent) return null;

      return {
        avatar: agent.avatar,
        backgroundColor: agent.backgroundColor,
        description: clipDescription(agent.description),
        title: agent.title,
      };
    }
    case 'document': {
      const document = await documentService.getDocumentById(id);
      if (!document) return null;

      return {
        description: clipDescription(document.content),
        title: document.title || document.filename,
      };
    }
    case 'task': {
      const task = (await taskService.getDetail(id)).data;
      if (!task) return null;

      return {
        description: clipDescription(task.description || task.instruction),
        title: task.name || task.identifier,
      };
    }
  }
};

/**
 * {@link readEntityPreview}, answering `null` when the entity is gone or no
 * longer visible to the viewer: some reads reject instead of
 * resolving to nothing, and either way the remembered preview must go.
 */
export const fetchEntityPreview = async (
  params: EntityPreviewParams,
): Promise<EntityPreview | null> => {
  try {
    return await readEntityPreview(params);
  } catch (error) {
    if (isTrpcErrorCode(error, 'NOT_FOUND') || isTrpcErrorCode(error, 'FORBIDDEN')) return null;
    throw error;
  }
};
