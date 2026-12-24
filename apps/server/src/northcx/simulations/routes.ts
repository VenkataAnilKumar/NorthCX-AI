import { z } from 'zod';

import { call, id, proceduresFor, version } from '@/server/northcx/shared/procedures';

import { SimulationsApi } from './api';

const { connectedProcedure, personProcedure } = proceduresFor(SimulationsApi);

const testName = z.string().regex(/^[\w.-]{1,120}$/);

/** NorthCX checks a test strictly and says what is wrong with it, so the parts are passed on as they are. */
const test = z.looseObject({
  agent: id,
  name: testName,
  turns: z.array(z.record(z.string(), z.unknown())).min(1).max(50),
});

export const simulationsRoutes = {
  createTest: personProcedure
    .input(test)
    .mutation(({ ctx, input }) => call(() => ctx.northcx.createTest(input))),

  deleteTest: personProcedure
    .input(z.object({ name: testName }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.deleteTest(input.name))),

  // It writes an audit entry, so it is never repeated like a query.
  draftTest: personProcedure
    .input(z.object({ sessionId: id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.draftTest(input.sessionId))),

  runTests: personProcedure
    .input(
      z.object({
        agent: id,
        mode: z.enum(['demo', 'live', 'scripted']),
        only: testName.optional(),
        version: version.optional(),
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.runTests(input))),

  test: connectedProcedure
    .input(z.object({ name: testName }))
    .query(({ ctx, input }) => call(() => ctx.northcx.test(input.name))),

  testRun: connectedProcedure
    .input(z.object({ id }))
    .query(({ ctx, input }) => call(() => ctx.northcx.testRun(input.id))),

  testRuns: connectedProcedure.query(({ ctx }) => call(() => ctx.northcx.testRuns())),

  tests: connectedProcedure.query(({ ctx }) => call(ctx.northcx.tests)),

  updateTest: personProcedure
    .input(test)
    .mutation(({ ctx, input }) => call(() => ctx.northcx.updateTest(input))),
};
