import { TRPCError } from '@trpc/server';
import { z } from 'zod';

import { checkpointTaskPairsMatch } from '@/database/models/task/checkpoint';
import { router } from '@/libs/trpc/lambda';
import { normalizeCheckpointTaskRefs, resolveTaskOrThrow } from '@/server/services/task/utils';

import { idInput, taskProcedure, taskProcedureWrite } from './procedures';

const checkpointTaskRefSchema = z.object({ id: z.string(), identifier: z.string() });

export const checkpointRouter = router({
  getCheckpoint: taskProcedure.input(idInput).query(async ({ input, ctx }) => {
    try {
      const model = ctx.taskModel;
      const task = await resolveTaskOrThrow(model, input.id);
      const checkpoint = model.getCheckpointConfig(task);
      const references = (
        ids: string[] | undefined,
        pairs: { id: string; identifier: string }[] | undefined,
      ) => (checkpointTaskPairsMatch(ids, pairs) ? pairs!.map((pair) => pair.id) : (ids ?? []));
      const refs = [
        ...references(checkpoint.tasks?.beforeIds, checkpoint.tasks?.beforeTasks),
        ...references(checkpoint.tasks?.afterIds, checkpoint.tasks?.afterTasks),
      ];
      const resolved = await model.resolveRefs(refs);
      const display = (
        values: string[] | undefined,
        pairs: { id: string; identifier: string }[] | undefined,
      ) =>
        checkpointTaskPairsMatch(values, pairs)
          ? pairs!.map((pair) => ({
              id: pair.id,
              identifier: resolved.byRef.get(pair.id)?.identifier ?? pair.identifier,
            }))
          : values?.map((ref) => {
              const task = resolved.byRef.get(ref);
              return task?.identifier === ref
                ? { id: task.id, identifier: task.identifier }
                : { identifier: ref };
            });
      return {
        data: {
          ...checkpoint,
          beforeTasks: display(checkpoint.tasks?.beforeIds, checkpoint.tasks?.beforeTasks),
          afterTasks: display(checkpoint.tasks?.afterIds, checkpoint.tasks?.afterTasks),
        },
        success: true,
      };
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      console.error('[task:getCheckpoint]', error);
      throw new TRPCError({
        cause: error,
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to get checkpoint',
      });
    }
  }),
  updateCheckpoint: taskProcedureWrite
    .input(
      idInput.merge(
        z.object({
          checkpoint: z.object({
            onAgentRequest: z.boolean().optional(),
            tasks: z
              .object({
                afterIds: z.array(z.string()).optional(),
                afterTasks: z.array(checkpointTaskRefSchema).optional(),
                beforeIds: z.array(z.string()).optional(),
                beforeTasks: z.array(checkpointTaskRefSchema).optional(),
              })
              .optional(),
            topic: z
              .object({
                after: z.boolean().optional(),
                before: z.boolean().optional(),
              })
              .optional(),
          }),
        }),
      ),
    )
    .mutation(async ({ input, ctx }) => {
      const { id, checkpoint } = input;
      try {
        const model = ctx.taskModel;
        const resolved = await resolveTaskOrThrow(model, id);
        const task = await model.updateCheckpointConfig(
          resolved.id,
          await normalizeCheckpointTaskRefs(model, checkpoint, model.getCheckpointConfig(resolved)),
        );
        if (!task) throw new TRPCError({ code: 'NOT_FOUND', message: 'Task not found' });
        return {
          data: model.getCheckpointConfig(task),
          message: 'Checkpoint updated',
          success: true,
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        console.error('[task:updateCheckpoint]', error);
        throw new TRPCError({
          cause: error,
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to update checkpoint',
        });
      }
    }),
});
