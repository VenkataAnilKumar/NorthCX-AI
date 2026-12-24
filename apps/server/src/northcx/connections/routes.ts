import { z } from 'zod';

import { call, proceduresFor } from '@/server/northcx/shared/procedures';

import { ConnectionsApi } from './api';

const { connectedProcedure, personProcedure } = proceduresFor(ConnectionsApi);

const host = z.string().trim().min(1).max(253);
const port = z.number().int().min(1).max(65_535);

const phoneId = z.enum(['sms', 'whatsapp']);
const phoneForm = z.object({
  account: z.string().trim().min(1).max(60),
  agent: z.string().min(1).max(80),
  publicAddress: z.string().trim().min(1).max(300),
  token: z.string().trim().min(1).max(2000).optional(),
});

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

  phoneChannel: connectedProcedure
    .input(z.object({ id: phoneId }))
    .query(({ ctx, input }) => call(() => ctx.northcx.phoneChannel(input.id))),

  savePhoneChannel: personProcedure
    .input(
      z.discriminatedUnion('id', [
        phoneForm.extend({ id: z.literal('sms'), number: z.string().trim().min(1).max(40) }),
        phoneForm.extend({
          appSecret: z.string().trim().min(1).max(200).optional(),
          id: z.literal('whatsapp'),
        }),
      ]),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.savePhoneChannel(input))),

  switchPhoneChannel: personProcedure
    .input(z.object({ enabled: z.boolean(), id: phoneId }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.switchPhoneChannel(input.id, input.enabled)),
    ),

  removePhoneChannel: personProcedure
    .input(z.object({ id: phoneId }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.removePhoneChannel(input.id))),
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

const systemId = z.object({ id: z.string().min(1).max(40) });

export const systemRoutes = {
  systems: connectedProcedure.query(({ ctx }) => call(ctx.northcx.systems)),

  addSystem: personProcedure
    .input(
      z.object({
        name: z.string().min(1).max(24),
        token: z.string().min(1).max(4000).optional(),
        url: z.string().min(1).max(500),
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.addSystem(input))),

  changeSystem: personProcedure
    .input(
      systemId.extend({
        enabled: z.boolean().optional(),
        token: z.string().min(1).max(4000).optional(),
        trusted: z.boolean().optional(),
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.changeSystem(input))),

  reviewSystem: personProcedure
    .input(systemId)
    .mutation(({ ctx, input }) => call(() => ctx.northcx.reviewSystem(input.id))),

  allowActions: personProcedure
    .input(systemId.extend({ tools: z.record(z.string().max(100), z.string().max(200)) }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.allowActions(input.id, input.tools))),

  removeSystem: personProcedure
    .input(systemId)
    .mutation(({ ctx, input }) => call(() => ctx.northcx.removeSystem(input.id))),
};
