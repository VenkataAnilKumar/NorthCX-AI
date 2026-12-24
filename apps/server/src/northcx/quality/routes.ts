import { z } from 'zod';

import { call, id, proceduresFor } from '@/server/northcx/shared/procedures';

import { QualityApi } from './api';

const { connectedProcedure, personProcedure } = proceduresFor(QualityApi);

/** NorthCX checks the rules themselves and says what is wrong with one. */
const scorecard = z.object({
  criteria: z
    .array(
      z.object({
        check: z.string().max(40),
        id: z.string().max(30),
        label: z.string().max(120),
        n: z.number().int().optional(),
        phrases: z.array(z.string().max(80)).max(20).optional(),
        weight: z.number().int(),
      }),
    )
    .min(1)
    .max(20),
  passMark: z.number().min(1).max(100),
  sample: z.number().min(0).max(1),
});

export const qualityRoutes = {
  addCoachingNote: personProcedure
    .input(
      z.object({
        about: z.string().trim().min(2).max(80),
        note: z.string().trim().min(5).max(300),
        sessionId: id,
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.addCoachingNote(input))),

  coachingNotes: connectedProcedure
    .input(z.object({ sessionId: id.optional() }))
    .query(({ ctx, input }) => call(() => ctx.northcx.coachingNotes(input.sessionId))),

  deleteCoachingNote: personProcedure
    .input(z.object({ id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.deleteCoachingNote(input.id))),

  // It costs a call to the AI model, so it is never repeated like a query.
  opinion: personProcedure
    .input(z.object({ sessionId: id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.opinion(input.sessionId))),

  qualityResults: connectedProcedure
    .input(z.object({ days: z.number().int().min(1).max(90) }))
    .query(({ ctx, input }) => call(() => ctx.northcx.qualityResults(input.days))),

  resetScorecard: personProcedure.mutation(({ ctx }) => call(ctx.northcx.resetScorecard)),

  review: personProcedure
    .input(
      z.object({
        failures: z.array(z.string().max(40)).max(9),
        handoff: z.enum(['needed', 'not_applicable', 'unneeded']),
        note: z.string().trim().max(1000),
        sessionId: id,
        verdict: z.enum(['correct', 'wrong']),
      }),
    )
    .mutation(({ ctx, input: { sessionId, ...review } }) =>
      call(() => ctx.northcx.review(sessionId, review)),
    ),

  reviewQueue: connectedProcedure
    .input(
      z.object({
        agentId: id.optional(),
        days: z.number().int().min(1).max(90),
        reviewed: z.boolean(),
      }),
    )
    .query(({ ctx, input }) => call(() => ctx.northcx.reviewQueue(input))),

  saveScorecard: personProcedure
    .input(scorecard)
    .mutation(({ ctx, input }) => call(() => ctx.northcx.saveScorecard(input))),

  scorecard: connectedProcedure.query(({ ctx }) => call(ctx.northcx.scorecard)),
};
