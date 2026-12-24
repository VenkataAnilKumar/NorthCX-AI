import { z } from 'zod';

import { call, proceduresFor } from '@/server/northcx/shared/procedures';

import { ConnectionsApi } from './api';

const { connectedProcedure, personProcedure } = proceduresFor(ConnectionsApi);

const host = z.string().trim().min(1).max(253);
const port = z.number().int().min(1).max(65_535);

export const channelRoutes = {
  channels: connectedProcedure.query(({ ctx }) => call(ctx.northcx.channels)),

  emailChannel: connectedProcedure.query(({ ctx }) => call(ctx.northcx.emailChannel)),

  saveEmailChannel: personProcedure
    .input(
      z.object({
        address: z.string().trim().min(1).max(254),
        agent: z.string().min(1).max(80),
        fromName: z.string().trim().max(80),
        imapHost: host,
        imapPort: port,
        password: z.string().min(1).max(500).optional(),
        smtpHost: host,
        smtpPort: port,
        username: z.string().trim().min(1).max(254),
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.saveEmailChannel(input))),

  switchEmailChannel: personProcedure
    .input(z.object({ enabled: z.boolean() }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.switchEmailChannel(input.enabled))),

  testEmailChannel: personProcedure
    .input(z.object({ to: z.string().trim().min(1).max(254) }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.testEmailChannel(input.to))),

  removeEmailChannel: personProcedure.mutation(({ ctx }) => call(ctx.northcx.removeEmailChannel)),
};

export const shopRoutes = {
  shop: connectedProcedure.query(({ ctx }) => call(ctx.northcx.shop)),

  saveShop: personProcedure
    .input(
      z.object({
        address: z.string().trim().min(1).max(300),
        key: z.string().trim().min(1).max(200).optional(),
        secret: z.string().trim().min(1).max(200).optional(),
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.saveShop(input))),

  switchShop: personProcedure
    .input(z.object({ enabled: z.boolean() }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.switchShop(input.enabled))),

  limitRefunds: personProcedure
    .input(z.object({ amount: z.number().positive().max(1_000_000).nullable() }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.limitRefunds(input.amount))),

  removeShop: personProcedure.mutation(({ ctx }) => call(ctx.northcx.removeShop)),
};
