import { currentReference } from '@northcx/utils/server/reference';
import { TRPCError } from '@trpc/server';
import { getHTTPStatusCodeFromError } from '@trpc/server/http';
import { z } from 'zod';

import { ConnectorModel } from '@/database/models/connector';
import type { NorthCXDatabase } from '@/database/type';
import { getNorthCXEnv } from '@/envs/northcx';
import { authedProcedure } from '@/libs/trpc/lambda';
import { trpc } from '@/libs/trpc/lambda/init';
import { serverDatabase } from '@/libs/trpc/lambda/middleware';
import { KeyVaultsGateKeeper } from '@/server/modules/KeyVaultsEncrypt';
import { isPersonSession } from '@/server/routers/lambda/_helpers/personSession';

import { type NorthCXClient, NorthCXError, northcxMcpUrl } from './client';

export const CONNECTOR = 'northcx';

const CODES: Record<number, TRPCError['code']> = {
  400: 'BAD_REQUEST',
  402: 'PAYMENT_REQUIRED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'BAD_REQUEST',
  429: 'TOO_MANY_REQUESTS',
  503: 'SERVICE_UNAVAILABLE',
};

export const call = async <T>(run: () => Promise<T>): Promise<T> => {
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
 * What opens NorthCX for this person: the pass of their sign-in (`pass.ts`) or
 * an access key of their own. It is kept encrypted on their personal `northcx`
 * connector, so the chat tools and these screens share one connection and
 * NorthCX's audit log names the person. It is only ever sent to the address
 * the operator set.
 */
export const findConnection = async (db: NorthCXDatabase, userId: string) => {
  const baseUrl = getNorthCXEnv().NORTHCX_API_URL;
  const gateKeeper = await KeyVaultsGateKeeper.initWithEnvKey();
  const connectorModel = new ConnectorModel(db, userId, undefined, gateKeeper);
  const connector = baseUrl ? await connectorModel.findScopedByIdentifier(CONNECTOR) : null;
  const key =
    baseUrl &&
    connector?.mcpServerUrl === northcxMcpUrl(baseUrl) &&
    connector.credentials?.type === 'bearer'
      ? connector.credentials.token
      : undefined;

  return { baseUrl, connector, connectorModel, key };
};

export type Connection = Awaited<ReturnType<typeof findConnection>>;

/**
 * Ends the message of a fault with the number of the request, which both servers' logs have.
 * What somebody can put right themselves (a missing role, a setting) needs no number.
 */
const nameReference = trpc.middleware(async ({ next }) => {
  const result = await next();
  const reference = currentReference();
  if (result.ok || !reference || getHTTPStatusCodeFromError(result.error) < 500) return result;

  const { cause, code, message } = result.error;
  const known = cause instanceof NorthCXError;
  if (known && cause.status === 501) return result;
  throw new TRPCError({
    cause: cause ?? result.error,
    code,
    message: `${known ? message : 'Something went wrong in NorthCX.'} Reference: ${reference}`,
  });
});

export const northcxProcedure = authedProcedure
  .use(nameReference)
  .use(serverDatabase)
  .use(async ({ ctx, next }) => next({ ctx: await findConnection(ctx.serverDB, ctx.userId) }));

/** Never an API key or an agent's own login: an agent must not decide what waits for a person, or change what agents answer from. */
export const requirePerson = trpc.middleware(({ ctx, next }) => {
  if (!isPersonSession(ctx))
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Only a signed-in person can do this.' });
  return next();
});

export const notConfigured = () =>
  new TRPCError({
    code: 'PRECONDITION_FAILED',
    message: 'NORTHCX_API_URL is not set on this server.',
  });

/** One tab's procedures, with that tab's calls to the agent server as `ctx.northcx`. */
export const proceduresFor = <T extends NorthCXClient>(
  Api: new (baseUrl: string, key: string) => T,
) => {
  const connectedProcedure = northcxProcedure.use(async ({ ctx, next }) => {
    if (!ctx.baseUrl) throw notConfigured();
    if (!ctx.key)
      throw new TRPCError({ code: 'PRECONDITION_FAILED', message: 'Connect NorthCX first.' });
    return next({ ctx: { northcx: new Api(ctx.baseUrl, ctx.key) } });
  });
  return {
    connectedProcedure,
    /** For anything that changes NorthCX, or that opens a customer's record. */
    personProcedure: connectedProcedure.use(requirePerson),
  };
};

export const id = z.string().min(1).max(200);

export const version = z.number().int().min(1);
