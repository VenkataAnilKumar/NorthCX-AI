import { z } from 'zod';

import { call, id, proceduresFor } from '@/server/northcx/shared/procedures';

import { CostsApi } from './api';

const { connectedProcedure, personProcedure } = proceduresFor(CostsApi);

export const costsRoutes = {
  costs: connectedProcedure
    .input(z.object({ days: z.number().int().min(1).max(90) }))
    .query(({ ctx, input }) => call(() => ctx.northcx.costs(input.days))),

  removeLimits: personProcedure.mutation(({ ctx }) => call(ctx.northcx.removeLimits)),

  removePrice: personProcedure
    .input(z.object({ model: id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.removePrice(input.model))),

  saveLimits: personProcedure
    .input(
      z.object({
        currency: z.string().length(3),
        dailyMoneyLimit: z.number().positive().nullable(),
        dailyTokenLimit: z.number().int().min(1000).nullable(),
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.saveLimits(input))),

  savePrice: personProcedure
    .input(
      z.object({
        inputPerMillion: z.number().min(0),
        model: id,
        outputPerMillion: z.number().min(0),
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.savePrice(input))),
};
