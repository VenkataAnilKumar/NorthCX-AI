import { TRPCError } from '@trpc/server';
import { z } from 'zod';

import { call, id, proceduresFor } from '@/server/northcx/shared/procedures';

import { ConversationsApi } from './api';

const { connectedProcedure, personProcedure } = proceduresFor(ConversationsApi);

export const conversationsRoutes = {
  conversation: connectedProcedure
    .input(z.object({ sessionId: id }))
    .query(({ ctx, input }) => call(() => ctx.northcx.conversation(input.sessionId))),

  conversations: connectedProcedure
    .input(
      z.object({
        agentId: id.optional(),
        days: z.number().int().min(1).max(365).optional(),
        handedOff: z.boolean().optional(),
        q: z.string().trim().max(200).optional(),
        status: z.string().max(40).optional(),
        tag: z.string().max(40).optional(),
      }),
    )
    .query(({ ctx, input }) => call(() => ctx.northcx.conversations(input))),

  eraseConversation: personProcedure
    .input(z.object({ id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.eraseConversation(input.id))),

  tag: personProcedure
    .input(z.object({ on: z.boolean(), sessionId: id, tag: z.string().max(200) }))
    .mutation(({ ctx, input }) => {
      if (!/^[\da-z][\d_a-z-]{0,39}$/.test(input.tag))
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message:
            'A tag has up to 40 letters a to z, digits, hyphens or underscores, and starts with a letter or digit.',
        });
      return call(() => ctx.northcx.tag(input.sessionId, input.tag, input.on));
    }),
};
