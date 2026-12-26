import { isDesktopOidcClient, LOBOT_MOBILE_CLIENT_ID } from '@northcx/const';

/**
 * Whether a person sends this request: their browser session, or one of the NorthCX apps they
 * signed in to. Never an API key, a run's operation token (`caller:act` included), or the `lh`
 * login an agent's shell can reach, so an agent can never answer for the person.
 */
export const isPersonSession = (ctx: {
  apiKeyScopes?: unknown;
  oidcAuth?: Record<string, unknown> | null;
  oidcClientId?: string;
}) => {
  if (ctx.apiKeyScopes !== undefined) return false;
  if (!ctx.oidcAuth) return true;
  const app = isDesktopOidcClient(ctx.oidcClientId) || ctx.oidcClientId === LOBOT_MOBILE_CLIENT_ID;
  return app && ctx.oidcAuth.purpose === undefined;
};
