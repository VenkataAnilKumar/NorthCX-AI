import type { AgentServer, NorthCXStatus } from '@northcx/types';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';

import { UserModel } from '@/database/models/user';
import {
  ConnectorMcpConnectionType,
  ConnectorSourceType,
  ConnectorStatus,
} from '@/database/schemas';
import { isPersonSession } from '@/server/routers/lambda/_helpers/personSession';

import { NorthCXClient, NorthCXError, northcxMcpUrl } from './client';
import { passFor } from './pass';
import {
  call,
  type Connection,
  CONNECTOR,
  northcxProcedure,
  notConfigured,
  requirePerson,
} from './procedures';

/** Keeps what opens the agent server for this person, for these screens and for their assistants' tools. */
const keep = async ({ connector, connectorModel }: Connection, baseUrl: string, token: string) => {
  const fields = {
    credentials: JSON.stringify({ token, type: 'bearer' }),
    mcpConnectionType: ConnectorMcpConnectionType.http,
    mcpServerUrl: northcxMcpUrl(baseUrl),
    mcpStdioConfig: null,
    sourceType: ConnectorSourceType.custom,
    status: ConnectorStatus.disconnected,
  };
  if (connector && (await connectorModel.update(connector.id, fields))) return connector.id;

  const claim = await connectorModel.createUnlessIdentifierHeld({
    ...fields,
    identifier: CONNECTOR,
    isEnabled: true,
    name: 'NorthCX',
  });
  if ('created' in claim) return claim.created.id;
  // Another tab connected in between.
  if (await connectorModel.update(claim.holder.id, fields)) return claim.holder.id;
  throw new TRPCError({ code: 'CONFLICT', message: 'The connection changed. Try again.' });
};

/** Whether the saved access key works. */
const checkKey = async (baseUrl: string, key?: string): Promise<NorthCXStatus> => {
  if (!key) return { configured: true, connected: false, permissions: [] };
  try {
    const { name, permissions } = await new NorthCXClient(baseUrl, key).me();
    // The pass of somebody without a role is genuine, but opens nothing.
    if (permissions.length === 0) return { configured: true, connected: false, permissions };
    return { configured: true, connected: true, name, permissions };
  } catch (error) {
    if (error instanceof NorthCXError && error.status === 401)
      return { configured: true, connected: false, permissions: [] };
    return call(() => Promise.reject(error));
  }
};

/** Connecting a person: by their sign-in to this app, or by an access key of their own. */
export const connectionRoutes = {
  status: northcxProcedure.query(async ({ ctx }): Promise<NorthCXStatus> => {
    const { baseUrl, connector, key } = ctx;
    if (!baseUrl) return { configured: false, connected: false, permissions: [] };

    const pass = passFor(ctx.userId);
    // A program that uses this app's API gets no further than the person it belongs to already is.
    if (!pass || !isPersonSession(ctx)) return checkKey(baseUrl, key);

    const user = await UserModel.findById(ctx.serverDB, ctx.userId);
    const email = user?.email ?? '';
    let answer: AgentServer.SignIn;
    try {
      answer = await new NorthCXClient(baseUrl, pass).signIn({
        email,
        emailConfirmed: user?.emailVerified ?? false,
        name: user?.fullName || user?.username || email,
      });
    } catch (error) {
      // An agent server that does not know passes yet, or has another secret.
      const unknown = error instanceof NorthCXError && [400, 401, 404].includes(error.status);
      if (!unknown) return call(() => Promise.reject(error));
      const status = await checkKey(baseUrl, key === pass ? undefined : key);
      if (status.connected) return status;
      throw new TRPCError({
        code: 'PRECONDITION_FAILED',
        message:
          'The agent server does not accept sign-ins from this app. Give both the same NORTHCX_APP_SECRET, then restart them.',
      });
    }

    const { name, needsFirstAdmin, permissions, state } = answer;
    if (state === 'active') {
      const connectorId = key === pass && connector ? connector.id : await keep(ctx, baseUrl, pass);
      const toolsPending = key !== pass || connector?.status === ConnectorStatus.disconnected;
      return {
        configured: true,
        connected: true,
        name,
        permissions,
        signIn: state,
        ...(toolsPending && { connectorId }),
      };
    }

    // Whoever had a key before sign-in was switched on keeps working with it until they get a role.
    if (state === 'waiting' && key && key !== pass) {
      const status = await checkKey(baseUrl, key);
      if (status.connected) return status;
    }
    // Removed: their assistants must not go on with an older key either.
    if (state === 'removed' && key && key !== pass) await keep(ctx, baseUrl, pass);
    return {
      configured: true,
      connected: false,
      email,
      needsFirstAdmin,
      permissions: [],
      signIn: state,
    };
  }),

  connect: northcxProcedure
    .use(requirePerson)
    .input(z.object({ key: z.string().trim().min(1).max(500) }))
    .mutation(async ({ ctx, input }) => {
      const { baseUrl } = ctx;
      if (!baseUrl) throw notConfigured();
      if (!/^[\x21-\x7E]+$/.test(input.key))
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That is not an access key: it has spaces or characters a key cannot have.',
        });

      const me = await call(() => new NorthCXClient(baseUrl, input.key).me());
      if (me.openMode)
        throw new TRPCError({
          code: 'PRECONDITION_FAILED',
          message:
            'NorthCX runs without access keys, so it cannot record who decides. Set up access keys there first.',
        });
      return { connectorId: await keep(ctx, baseUrl, input.key), name: me.name };
    }),
};
