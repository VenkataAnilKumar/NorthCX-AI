import type { NorthCXStatus } from '@northcx/types';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';

import {
  ConnectorMcpConnectionType,
  ConnectorSourceType,
  ConnectorStatus,
} from '@/database/schemas';

import { NorthCXClient, NorthCXError, northcxMcpUrl } from './client';
import { call, CONNECTOR, northcxProcedure, notConfigured, requirePerson } from './procedures';

/** Connecting a person's own access key, and whether it works. */
export const connectionRoutes = {
  status: northcxProcedure.query(async ({ ctx }): Promise<NorthCXStatus> => {
    if (!ctx.baseUrl) return { configured: false, connected: false, permissions: [] };
    if (!ctx.key) return { configured: true, connected: false, permissions: [] };
    try {
      const me = await new NorthCXClient(ctx.baseUrl, ctx.key).me();
      return { configured: true, connected: true, name: me.name, permissions: me.permissions };
    } catch (error) {
      if (error instanceof NorthCXError && error.status === 401)
        return { configured: true, connected: false, permissions: [] };
      return call(() => Promise.reject(error));
    }
  }),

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

      const me = await call(() => new NorthCXClient(baseUrl, input.key).me());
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
};
