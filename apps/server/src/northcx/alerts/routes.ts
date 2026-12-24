import { z } from 'zod';

import { call, id, proceduresFor } from '@/server/northcx/shared/procedures';

import { AlertsApi } from './api';

const { connectedProcedure, personProcedure } = proceduresFor(AlertsApi);

export const alertsRoutes = {
  alerts: connectedProcedure.query(({ ctx }) => call(ctx.northcx.alerts)),

  saveAlertEmails: personProcedure
    .input(z.object({ emails: z.array(z.string().max(254)).max(20) }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.saveAlertEmails(input.emails))),

  saveAlertRule: personProcedure
    .input(
      z.object({
        minSamples: z.number().int().min(1),
        name: id,
        on: z.boolean(),
        threshold: z.number().positive(),
        windowMinutes: z.number().int().min(1).max(1440),
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.saveAlertRule(input))),

  testAlert: personProcedure.mutation(({ ctx }) => call(ctx.northcx.testAlert)),
};
