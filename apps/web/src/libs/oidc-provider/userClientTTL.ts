// Clients created by users are third-party apps: a leaked access token should
// stop working within the hour, and they hold refresh tokens to renew it.
export const USER_CLIENT_ACCESS_TOKEN_TTL = 60 * 60;

/** A resource server's own lifetime wins; a numeric `ttl.AccessToken` would override it. */
export const defaultAccessTokenTTL = (
  token: { clientId?: string; resourceServer?: { accessTokenTTL?: number } },
  fallback: number,
) =>
  token.resourceServer?.accessTokenTTL ??
  (token.clientId?.startsWith('lca_') ? USER_CLIENT_ACCESS_TOKEN_TTL : fallback);
