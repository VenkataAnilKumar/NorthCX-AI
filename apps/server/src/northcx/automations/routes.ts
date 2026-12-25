import { z } from 'zod';

import { call, id, proceduresFor } from '@/server/northcx/shared/procedures';

import { AutomationsApi } from './api';

const { connectedProcedure, personProcedure } = proceduresFor(AutomationsApi);

/** NorthCX checks the steps themselves and says what is wrong with one. */
const automation = z.object({
  description: z.string().max(500).optional(),
  id: z.string().min(3).max(40),
  limits: z.object({ maxSeconds: z.number().int() }).optional(),
  name: z.string().trim().min(3).max(80),
  steps: z
    .array(z.looseObject({ id: z.string().max(30), kind: z.string().max(20) }))
    .min(1)
    .max(10),
  trigger: z.object({
    event: z.string().max(60).optional(),
    everyHours: z.number().optional(),
    type: z.enum(['event', 'manual', 'schedule', 'webhook']),
    when: z.string().max(500).optional(),
  }),
});

export const automationsRoutes = {
  answerAutomationRun: personProcedure
    .input(z.object({ approve: z.boolean(), id, note: z.string().trim().max(300).optional() }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.answerAutomationRun(input.id, input.approve, input.note)),
    ),

  automation: connectedProcedure
    .input(z.object({ id }))
    .query(({ ctx, input }) => call(() => ctx.northcx.automation(input.id))),

  automationCatalog: connectedProcedure.query(({ ctx }) =>
    call(() => ctx.northcx.automationCatalog()),
  ),

  automationRun: connectedProcedure
    .input(z.object({ id }))
    .query(({ ctx, input }) => call(() => ctx.northcx.automationRun(input.id))),

  automationRuns: connectedProcedure
    .input(z.object({ id }))
    .query(({ ctx, input }) => call(() => ctx.northcx.automationRuns(input.id))),

  automations: connectedProcedure.query(({ ctx }) => call(() => ctx.northcx.automations())),

  changeAutomation: personProcedure
    .input(
      z.object({
        action: z.enum(['approve', 'pause', 'propose', 'reject', 'resume', 'retire']),
        id,
        note: z.string().trim().max(300).optional(),
      }),
    )
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.changeAutomation(input.id, input.action, input.note)),
    ),

  newAutomationSecret: personProcedure
    .input(z.object({ id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.newAutomationSecret(input.id))),

  runAutomation: personProcedure
    .input(z.object({ id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.runAutomation(input.id))),

  saveAutomation: personProcedure
    .input(z.object({ definition: automation, isNew: z.boolean() }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.saveAutomation(input.definition, input.isNew)),
    ),

  switchAutomations: personProcedure
    .input(z.object({ enabled: z.boolean() }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.switchAutomations(input.enabled))),
};
