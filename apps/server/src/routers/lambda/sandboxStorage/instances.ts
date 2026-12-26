import { router } from '@/libs/trpc/lambda';

import { instanceProcedure } from './procedures';
import { getInstanceInputSchema } from './schemas';

/**
 * Folders an old conversation may still be bound to. None are made any more:
 * a conversation works in an ordinary folder of the drive.
 */
export const instancesRouter = router({
  /** Where such a folder is, for the conversation's Files panel. */
  getInstance: instanceProcedure.input(getInstanceInputSchema).query(async ({ ctx, input }) => {
    const instance = await ctx.instanceModel.findById(input.id);
    if (!instance) return null;

    // Which of the caller's drives it is on: `null` on a drive that is not
    // theirs, which the run refuses.
    return { ...instance, drive: ctx.drives.driveOf(instance.providerScope) ?? null };
  }),
});
