import type { NorthCXStatus } from '@lobechat/types';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';

import { ConnectorModel } from '@/database/models/connector';
import {
  ConnectorMcpConnectionType,
  ConnectorSourceType,
  ConnectorStatus,
} from '@/database/schemas';
import { getNorthCXEnv } from '@/envs/northcx';
import { authedProcedure, router } from '@/libs/trpc/lambda';
import { trpc } from '@/libs/trpc/lambda/init';
import { serverDatabase } from '@/libs/trpc/lambda/middleware';
import { KeyVaultsGateKeeper } from '@/server/modules/KeyVaultsEncrypt';
import { NorthCXError, northcxMcpUrl, NorthCXService } from '@/server/services/northcx';

import { isPersonSession } from './vault';

const CONNECTOR = 'northcx';

const CODES: Record<number, TRPCError['code']> = {
  400: 'BAD_REQUEST',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'BAD_REQUEST',
  429: 'TOO_MANY_REQUESTS',
  503: 'SERVICE_UNAVAILABLE',
};

const call = async <T>(run: () => Promise<T>): Promise<T> => {
  try {
    return await run();
  } catch (error) {
    if (!(error instanceof NorthCXError)) throw error;
    // Never pass 401 on: this app reads it as its own session having ended.
    if (error.status === 401)
      throw new TRPCError({
        code: 'PRECONDITION_FAILED',
        message: 'NorthCX does not accept your access key. Connect again with a valid one.',
      });
    throw new TRPCError({
      cause: error,
      code: CODES[error.status] ?? 'INTERNAL_SERVER_ERROR',
      message: error.message,
    });
  }
};

/**
 * The person's own NorthCX access key, kept encrypted on their personal
 * `northcx` connector, so the chat tools and these screens share one
 * connection and NorthCX's audit log names the person. The key is only ever
 * sent to the address the operator set.
 */
const northcxProcedure = authedProcedure.use(serverDatabase).use(async ({ ctx, next }) => {
  const baseUrl = getNorthCXEnv().NORTHCX_API_URL;
  const gateKeeper = await KeyVaultsGateKeeper.initWithEnvKey();
  const connectorModel = new ConnectorModel(ctx.serverDB, ctx.userId, undefined, gateKeeper);
  const connector = baseUrl ? await connectorModel.findScopedByIdentifier(CONNECTOR) : null;
  const key =
    baseUrl &&
    connector?.mcpServerUrl === northcxMcpUrl(baseUrl) &&
    connector.credentials?.type === 'bearer'
      ? connector.credentials.token
      : undefined;

  return next({
    ctx: {
      baseUrl,
      connector,
      connectorModel,
      northcx: baseUrl && key ? new NorthCXService(baseUrl, key) : undefined,
    },
  });
});

/** Never an API key or an agent's own login: an agent must not decide what waits for a person. */
const requirePerson = trpc.middleware(({ ctx, next }) => {
  if (!isPersonSession(ctx))
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Only a signed-in person can do this.' });
  return next();
});

const notConfigured = () =>
  new TRPCError({
    code: 'PRECONDITION_FAILED',
    message: 'NORTHCX_API_URL is not set on this server.',
  });

const connectedProcedure = northcxProcedure.use(async ({ ctx, next }) => {
  if (!ctx.baseUrl) throw notConfigured();
  if (!ctx.northcx)
    throw new TRPCError({ code: 'PRECONDITION_FAILED', message: 'Connect NorthCX first.' });
  return next({ ctx: { northcx: ctx.northcx } });
});

const decisionProcedure = connectedProcedure.use(requirePerson);

const id = z.string().min(1).max(200);

export const northcxRouter = router({
  agents: connectedProcedure.query(({ ctx }) => call(ctx.northcx.agents)),

  approvals: connectedProcedure.query(({ ctx }) => call(ctx.northcx.approvals)),

  connect: northcxProcedure
    .use(requirePerson)
    .input(z.object({ key: z.string().trim().min(1).max(500) }))
    .mutation(async ({ ctx, input }) => {
      const { baseUrl, connector, connectorModel } = ctx;
      if (!baseUrl) throw notConfigured();
      if (!/^[\x21-\x7E]+$/.test(input.key))
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That is not an access key: it has spaces or characters a key cannot have.',
        });

      const me = await call(() => new NorthCXService(baseUrl, input.key).me());
      if (me.openMode)
        throw new TRPCError({
          code: 'PRECONDITION_FAILED',
          message:
            'NorthCX runs without access keys, so it cannot record who decides. Set up access keys there first.',
        });

      const fields = {
        credentials: JSON.stringify({ token: input.key, type: 'bearer' }),
        mcpConnectionType: ConnectorMcpConnectionType.http,
        mcpServerUrl: northcxMcpUrl(baseUrl),
        mcpStdioConfig: null,
        sourceType: ConnectorSourceType.custom,
        status: ConnectorStatus.disconnected,
      };
      if (connector && (await connectorModel.update(connector.id, fields)))
        return { connectorId: connector.id, name: me.name };

      const claim = await connectorModel.createUnlessIdentifierHeld({
        ...fields,
        identifier: CONNECTOR,
        isEnabled: true,
        name: 'NorthCX',
      });
      if ('created' in claim) return { connectorId: claim.created.id, name: me.name };
      // Another tab connected in between.
      if (await connectorModel.update(claim.holder.id, fields))
        return { connectorId: claim.holder.id, name: me.name };
      throw new TRPCError({ code: 'CONFLICT', message: 'The connection changed. Try again.' });
    }),

  conversation: connectedProcedure
    .input(z.object({ sessionId: id }))
    .query(({ ctx, input }) => call(() => ctx.northcx.conversation(input.sessionId))),

  conversations: connectedProcedure
    .input(
      z.object({
        agentId: id.optional(),
        days: z.number().int().min(1).max(365).optional(),
        handedOff: z.boolean().optional(),
        q: z.string().trim().max(200).optional(),
        status: z.string().max(40).optional(),
        tag: z.string().max(40).optional(),
      }),
    )
    .query(({ ctx, input }) => call(() => ctx.northcx.conversations(input))),

  decide: decisionProcedure
    .input(z.object({ approved: z.boolean(), id, note: z.string().trim().max(1000).optional() }))
    .mutation(({ ctx, input }) => {
      if (!input.approved && !input.note)
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Say why you are rejecting this.' });
      return call(() => ctx.northcx.decide(input.id, input.approved, input.note));
    }),

  handoffs: connectedProcedure.query(({ ctx }) => call(ctx.northcx.handoffs)),

  overview: connectedProcedure.query(({ ctx }) => call(ctx.northcx.overview)),

  reply: decisionProcedure
    .input(z.object({ id, text: z.string().trim().min(1).max(2000) }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.reply(input.id, input.text))),

  resolve: decisionProcedure
    .input(z.object({ id, note: z.string().trim().min(1).max(1000), returnToAgent: z.boolean() }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.resolve(input.id, input.note, input.returnToAgent)),
    ),

  tag: decisionProcedure
    .input(z.object({ on: z.boolean(), sessionId: id, tag: z.string().max(200) }))
    .mutation(({ ctx, input }) => {
      if (!/^[\da-z][\d_a-z-]{0,39}$/.test(input.tag))
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message:
            'A tag has up to 40 letters a to z, digits, hyphens or underscores, and starts with a letter or digit.',
        });
      return call(() => ctx.northcx.tag(input.sessionId, input.tag, input.on));
    }),

  status: northcxProcedure.query(async ({ ctx }): Promise<NorthCXStatus> => {
    if (!ctx.baseUrl) return { configured: false, connected: false, permissions: [] };
    if (!ctx.northcx) return { configured: true, connected: false, permissions: [] };
    try {
      const me = await ctx.northcx.me();
      return { configured: true, connected: true, name: me.name, permissions: me.permissions };
    } catch (error) {
      if (error instanceof NorthCXError && error.status === 401)
        return { configured: true, connected: false, permissions: [] };
      return call(() => Promise.reject(error));
    }
  }),
});
