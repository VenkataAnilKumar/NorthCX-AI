import { z } from 'zod';

import { call, id, proceduresFor } from '@/server/northcx/shared/procedures';

import { AnalyticsApi } from './api';

const { connectedProcedure } = proceduresFor(AnalyticsApi);

export const analyticsRoutes = {
  analytics: connectedProcedure
    .input(z.object({ agentId: id.optional(), days: z.number().int().min(1).max(90) }))
    .query(({ ctx, input }) => call(() => ctx.northcx.analytics(input.days, input.agentId))),
};
