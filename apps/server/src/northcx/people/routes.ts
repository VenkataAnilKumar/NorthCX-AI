import { z } from 'zod';

import { call, id, proceduresFor } from '@/server/northcx/shared/procedures';

import { PeopleApi } from './api';

const { connectedProcedure, personProcedure } = proceduresFor(PeopleApi);

export const peopleRoutes = {
  accessKeys: connectedProcedure.query(({ ctx }) => call(ctx.northcx.accessKeys)),

  createAccessKey: personProcedure
    .input(
      z.object({
        expiresInDays: z.number().int().min(1).max(3650).optional(),
        name: z.string().trim().min(1).max(80),
        role: z.string().min(1).max(40),
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.createAccessKey(input))),

  removeAccessKey: personProcedure
    .input(z.object({ id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.removeAccessKey(input.id))),
};
