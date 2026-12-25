import { notifyTaskAssigned } from '@/business/server/task/notifyTaskAssigned';
import { UserModel } from '@/database/models/user';
import { WorkspaceMemberModel } from '@/database/models/workspaceMember';
import { after } from '@/server/utils/scheduleAfterResponse';

import type { TaskRuntimeDeps } from './task';

type AssigneeCheck = { content: string; success: false } | { success: true };

/**
 * Assignee resolution and notification for the task runtime. Reads `deps`
 * lazily: the runtime factory swaps its models and workspace in after the
 * first call resolves the owning scope.
 */
export const createTaskAssigneeHelpers = (deps: TaskRuntimeDeps) => {
  const resolveAssigneeAgent = async (assigneeAgentId?: string | null): Promise<AssigneeCheck> => {
    if (!assigneeAgentId) return { success: true };

    const exists = await deps.agentModel.existsById(assigneeAgentId);
    return exists
      ? { success: true }
      : { content: `Assignee agent not found: ${assigneeAgentId}`, success: false };
  };

  // Human-readable label for a member assignee in tool output: "Alice (usr_1)".
  // Falls back to the bare id when no db is wired (unit tests) or lookup fails.
  const resolveMemberLabel = async (assigneeUserId: string): Promise<string> => {
    if (!deps.db) return assigneeUserId;
    try {
      const [[user], nicknames] = await Promise.all([
        UserModel.getDisplayInfoByIds(deps.db, [assigneeUserId]),
        deps.workspaceId && deps.userId
          ? new WorkspaceMemberModel(deps.db, deps.userId).getNicknames(deps.workspaceId, [
              assigneeUserId,
            ])
          : new Map<string, string>(),
      ]);
      const name =
        nicknames.get(assigneeUserId) || user?.fullName?.trim() || user?.username?.trim();
      return name ? `${name} (${assigneeUserId})` : assigneeUserId;
    } catch {
      return assigneeUserId;
    }
  };

  // Assignment ping (Linear-style), mirroring `task.create` in the router: the
  // runtime calls TaskService directly (to persist `context.origin`), so the
  // router's notify hook never fires for tool-created tasks. Delivered after
  // the response as best-effort work — the `@/business` slot defaults to a
  // no-op, and a rejecting implementation must not become an unhandled
  // rejection. Silent for self-assignment; the assignee lock already
  // guarantees the member can open the task (private tasks cannot be assigned
  // to anyone but their creator).
  const notifyMemberAssigned = (task: {
    assigneeUserId: string | null;
    id: string;
    identifier: string;
    name: string | null;
  }) => {
    const { assigneeUserId } = task;
    if (!assigneeUserId || !deps.userId || assigneeUserId === deps.userId) return;
    const params = {
      actorUserId: deps.userId,
      assigneeUserId,
      taskId: task.id,
      taskIdentifier: task.identifier,
      taskName: task.name,
      workspaceId: deps.workspaceId,
    };
    after(async () => {
      try {
        await notifyTaskAssigned(params);
      } catch (error) {
        console.error('[task-runtime] Failed to send assignment notification', error);
      }
    });
  };

  return { notifyMemberAssigned, resolveAssigneeAgent, resolveMemberLabel };
};
