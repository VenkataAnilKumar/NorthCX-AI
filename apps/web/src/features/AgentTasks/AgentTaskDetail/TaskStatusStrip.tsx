'use client';

import { Text } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import type { TaskStatus } from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { useTaskStore } from '@/store/task';
import { taskDetailSelectors } from '@/store/task/selectors';
import { useDensityTokens } from '@/styles/density';

import { getTaskStatusMeta } from '../features/taskStatusMeta';
import TaskStatusTag from '../features/TaskStatusTag';
import TaskDetailRunPauseAction, { useNextRunCountdown } from './TaskDetailRunPauseAction';

// The buttons stay beside the label while the column has room and wrap under
// it in narrow columns (Portal, beside the agent panel).
const styles = stylex.create({
  actions: {
    alignItems: 'center',
    display: { 'default': 'flex', ':empty': 'none' },
    flexShrink: 0,
    flexWrap: 'wrap',
    gap: 8,
  },
  inline: {
    alignItems: 'center',
    display: 'flex',
    flexWrap: 'wrap',
    gap: 10,
    paddingBlockStart: 2,
  },
  statusPill: {
    alignItems: 'center',
    color: cssVar.colorTextSecondary,
    display: 'inline-flex',
    gap: 6,
    minWidth: 0,
  },
});

/**
 * Where the task stands and what it needs from you, directly under the title.
 *
 * It carries the run / stop / schedule actions. The sidebar keeps the editable
 * status.
 */
const TaskStatusStrip = memo(() => {
  const { t } = useTranslation('chat');
  const taskId = useTaskStore(taskDetailSelectors.activeTaskId);
  const status = useTaskStore(taskDetailSelectors.activeTaskStatus) as TaskStatus | undefined;
  const scheduled = !!useTaskStore(taskDetailSelectors.activeTaskAutomationMode);
  const assigneeAgentId = useTaskStore(taskDetailSelectors.activeTaskAgentId);
  const assigneeUserId = useTaskStore(taskDetailSelectors.activeTaskAssigneeUserId);
  const canRun = useTaskStore(taskDetailSelectors.canRunActiveTask);
  const countdown = useNextRunCountdown();
  const { iconSize } = useDensityTokens();

  if (!taskId) return null;

  let subtitle: string | undefined;
  if (countdown) {
    subtitle =
      countdown.type === 'days'
        ? t('taskDetail.nextRunCountdownDays', countdown)
        : t('taskDetail.nextRunCountdown', countdown);
  } else if (canRun && !assigneeAgentId && !assigneeUserId) {
    subtitle = t('taskList.unassignedAgentHint');
  }

  return (
    <div {...stylex.props(styles.inline)} role={'status'}>
      <div {...stylex.props(styles.actions)}>
        <TaskDetailRunPauseAction />
      </div>
      <span {...stylex.props(styles.statusPill)}>
        <TaskStatusTag
          disableDropdown
          scheduled={scheduled}
          size={iconSize}
          status={status}
          taskIdentifier={taskId}
        />
        <Text ellipsis fontSize={13} type={'secondary'} weight={500}>
          {t(`taskDetail.${getTaskStatusMeta(status ?? 'backlog', scheduled).labelKey}` as never)}
        </Text>
      </span>
      {subtitle && (
        <Text ellipsis fontSize={12} type={'secondary'}>
          · {subtitle}
        </Text>
      )}
    </div>
  );
});

TaskStatusStrip.displayName = 'TaskStatusStrip';

export default TaskStatusStrip;
