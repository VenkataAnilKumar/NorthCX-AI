import { z } from 'zod';

import { call, proceduresFor } from '@/server/northcx/shared/procedures';

import { AuditLogApi } from './api';

const { connectedProcedure } = proceduresFor(AuditLogApi);

export const auditLogRoutes = {
  auditLog: connectedProcedure
    .input(
      z.object({
        action: z.string().max(100).optional(),
        actor: z.string().max(200).optional(),
        before: z.number().int().min(1).optional(),
      }),
    )
    .query(({ ctx, input }) => call(() => ctx.northcx.auditLog(input))),

  auditNames: connectedProcedure.query(({ ctx }) => call(ctx.northcx.auditNames)),

  checkAuditLog: connectedProcedure.query(({ ctx }) => call(ctx.northcx.checkAuditLog)),
};
