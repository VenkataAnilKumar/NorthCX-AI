import { z } from 'zod';

import { call, id, proceduresFor } from '@/server/northcx/shared/procedures';

import { PoliciesApi } from './api';

const { connectedProcedure, personProcedure } = proceduresFor(PoliciesApi);

/** NorthCX checks the settings of each kind of rule and says what is wrong with them. */
const rule = z.object({
  cases: z
    .array(
      z.object({
        expected: z.enum(['allowed', 'blocked']),
        input: z.unknown(),
        on: z.enum(['reply', 'tool']),
      }),
    )
    .max(50),
  config: z.record(z.string(), z.unknown()),
  policy: z.string().min(1).max(60),
});

export const policiesRoutes = {
  decidePolicy: personProcedure
    .input(
      z.object({
        decision: z.enum(['approve', 'propose', 'reject', 'retire']),
        id,
        note: z.string().trim().max(300).optional(),
      }),
    )
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.decidePolicy(input.id, input.decision, input.note)),
    ),

  policies: connectedProcedure.query(({ ctx }) => call(() => ctx.northcx.policies())),

  policyActions: connectedProcedure.query(({ ctx }) => call(() => ctx.northcx.policyActions())),

  savePolicy: personProcedure
    .input(
      rule.extend({
        appliesTo: z.array(z.string().max(60)).max(100),
        id: id.optional(),
        name: z.string().trim().min(3).max(80),
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.savePolicy(input))),

  tryPolicy: personProcedure
    .input(rule)
    .mutation(({ ctx, input }) => call(() => ctx.northcx.tryPolicy(input))),
};
