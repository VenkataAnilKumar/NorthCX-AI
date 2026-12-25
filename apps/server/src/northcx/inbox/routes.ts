import { TRPCError } from '@trpc/server';
import { z } from 'zod';

import { call, id, proceduresFor } from '@/server/northcx/shared/procedures';

import { InboxApi } from './api';

const { connectedProcedure, personProcedure } = proceduresFor(InboxApi);

export const inboxRoutes = {
  approvals: connectedProcedure.query(({ ctx }) => call(ctx.northcx.approvals)),

  decide: personProcedure
    .input(z.object({ approved: z.boolean(), id, note: z.string().trim().max(1000).optional() }))
    .mutation(({ ctx, input }) => {
      if (!input.approved && !input.note)
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Say why you are rejecting this.' });
      return call(() => ctx.northcx.decide(input.id, input.approved, input.note));
    }),

  drafts: connectedProcedure.query(({ ctx }) => call(ctx.northcx.drafts)),

  decideDraft: personProcedure
    .input(
      z.object({
        action: z.enum(['send', 'edit', 'reject']),
        id,
        note: z.string().trim().max(1000).optional(),
        reasons: z.array(z.string().max(40)).max(5).optional(),
        text: z.string().trim().max(4000).optional(),
      }),
    )
    .mutation(({ ctx, input: { id, ...decision } }) =>
      call(() => ctx.northcx.decideDraft(id, decision)),
    ),

  settleApproval: personProcedure
    .input(z.object({ happened: z.boolean(), id, note: z.string().trim().min(1).max(1000) }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.settle(input.id, input.happened, input.note)),
    ),

  handoffs: connectedProcedure.query(({ ctx }) => call(ctx.northcx.handoffs)),

  reply: personProcedure
    .input(z.object({ id, text: z.string().trim().min(1).max(2000) }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.reply(input.id, input.text))),

  resolve: personProcedure
    .input(z.object({ id, note: z.string().trim().min(1).max(1000), returnToAgent: z.boolean() }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.resolve(input.id, input.note, input.returnToAgent)),
    ),
};
