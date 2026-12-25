import type { CheckpointConfig, TaskItem } from '@northcx/types';
import { and, eq } from 'drizzle-orm';

import { tasks } from '../../schemas/task';
import type { NorthCXDatabase } from '../../type';
import { type TaskModelContext, taskOwnership } from './context';
import { writeRow } from './rows';

/**
 * Read-modify-write of the `config` column under a row lock. Every writer that
 * derives the next config from the current one must come through here, so two
 * of them cannot read the same snapshot and drop each other's key.
 */
export const rewriteConfig = async (
  ctx: TaskModelContext,
  id: string,
  next: (current: Record<string, any>) => Record<string, unknown>,
): Promise<TaskItem | null> => {
  return ctx.db.transaction(async (tx) => {
    const runner = tx as NorthCXDatabase;
    const [task] = await runner
      .select({ config: tasks.config })
      .from(tasks)
      .where(and(eq(tasks.id, id), taskOwnership(ctx)))
      .for('update')
      .limit(1);
    if (!task) return null;

    return writeRow(ctx, runner, id, {
      config: next((task.config as Record<string, any>) || {}),
    });
  });
};

export const getCheckpointConfig = (task: TaskItem): CheckpointConfig => {
  return (task.config as Record<string, any>)?.checkpoint || {};
};
