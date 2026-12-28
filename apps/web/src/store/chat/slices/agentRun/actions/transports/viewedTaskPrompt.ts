import { buildTaskDetailPrompt, buildTaskListPrompt } from '@northcx/prompts';
import type { ConversationContext } from '@northcx/types';

import { getTaskStoreState } from '@/store/task';

/**
 * Task Manager context for the task list or task detail page the Tasks side
 * conversation is opened on, built from the task store the page renders.
 * Returns undefined outside Tasks or before the viewed task has loaded.
 */
export const buildViewedTaskPrompt = (
  context: Pick<ConversationContext, 'defaultTaskAssigneeAgentId' | 'viewedTask'> | undefined,
): string | undefined => {
  const viewedTask = context?.viewedTask;
  if (!viewedTask) return;

  const taskState = getTaskStoreState();
  const defaultAssigneeAgentId = context.defaultTaskAssigneeAgentId;

  if (viewedTask.type === 'list') {
    const viewedList = taskState.activeTaskListKey
      ? taskState.taskListMap[taskState.activeTaskListKey]
      : undefined;
    const tasks = viewedList?.items ?? [];
    return buildTaskListPrompt({
      defaultAssigneeAgentId,
      filtered: taskState.activeTaskListFiltered,
      tasks,
      total: viewedList?.total || tasks.length,
    });
  }

  const task =
    taskState.taskDetailMap[taskState.taskRefIndex[viewedTask.taskId] ?? viewedTask.taskId];
  if (task) return buildTaskDetailPrompt({ defaultAssigneeAgentId, task });
};

/**
 * Static instructions for a local hetero agent: its own system context and the
 * Tasks page it was asked from.
 */
export const withHeteroContext = (
  agentSystemContext: string | undefined,
  context: Pick<ConversationContext, 'defaultTaskAssigneeAgentId' | 'viewedTask'>,
): string | undefined =>
  [agentSystemContext?.trim(), buildViewedTaskPrompt(context)].filter(Boolean).join('\n\n') ||
  undefined;
