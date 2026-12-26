import { PROJECT_MEMBER_ROLES } from '@northcx/types';
import { z } from 'zod';

import { authedProcedure, router } from '@/libs/trpc/lambda';
import { serverDatabase } from '@/libs/trpc/lambda/middleware';
import { ProjectReviewService } from '@/server/services/projectReview';

const procedure = authedProcedure.use(serverDatabase).use(async (opts) =>
  opts.next({
    ctx: { reviewService: new ProjectReviewService(opts.ctx.serverDB, opts.ctx.userId) },
  }),
);

const projectInput = z.object({ projectId: z.string().min(1) });
const roleSchema = z.enum(PROJECT_MEMBER_ROLES);

export const projectReviewRouter = router({
  listMembers: procedure
    .input(projectInput)
    .query(({ ctx, input }) => ctx.reviewService.listMembers(input.projectId)),

  listTransferCandidates: procedure
    .input(projectInput)
    .query(({ ctx, input }) => ctx.reviewService.listTransferCandidates(input.projectId)),

  removeMember: procedure
    .input(projectInput.extend({ userId: z.string().min(1) }))
    .mutation(({ ctx, input }) => ctx.reviewService.removeMember(input.projectId, input.userId)),

  setMemberRole: procedure
    .input(projectInput.extend({ userId: z.string().min(1), role: roleSchema.nullable() }))
    .mutation(({ ctx, input }) =>
      ctx.reviewService.setMemberRole(input.projectId, input.userId, input.role),
    ),

  transferProject: procedure
    .input(projectInput.extend({ userId: z.string().min(1) }))
    .mutation(({ ctx, input }) => ctx.reviewService.transferProject(input.projectId, input.userId)),
});
