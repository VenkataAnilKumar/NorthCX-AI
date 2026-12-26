import {
  AUTH_FAILURE_HEADER,
  AUTH_REQUIRED_HEADER,
  TRPC_ERROR_CODE_UNAUTHORIZED,
} from '@northcx/desktop-bridge';
import { type TRPCError } from '@trpc/server';

interface ResponseMetaParams {
  ctx?: unknown;
  errors: TRPCError[];
}

const isRuntimeError = (error: TRPCError) => {
  const cause = error.cause;
  if (!cause || typeof cause !== 'object') return false;

  return typeof (cause as { errorType?: unknown }).errorType === 'string';
};

/**
 * Create response metadata for TRPC handlers.
 *
 * This function handles:
 * 1. Forwarding custom headers from context (ctx.resHeaders)
 * 2. Adding X-Auth-Required header for NorthCX session UNAUTHORIZED errors
 *
 * The X-Auth-Required header allows the desktop app (BackendProxyProtocolManager)
 * to distinguish between real NorthCX session failures (e.g., token expired)
 * and other 401 errors (e.g., invalid API keys).
 */
export function createResponseMeta({ ctx, errors }: ResponseMetaParams): {
  headers: Headers | undefined;
} {
  const resHeaders =
    ctx && typeof ctx === 'object' && 'resHeaders' in ctx
      ? (ctx as { resHeaders?: HeadersInit }).resHeaders
      : undefined;
  const headers = resHeaders ? new Headers(resHeaders) : new Headers();

  // tRPC responses are scoped to the caller's credentials (Oidc-Auth / cookie)
  // and frequently carry decrypted keyVaults or other user data. GET queries are
  // otherwise HTTP-cacheable, so intermediaries — the Electron main process's
  // disk cache (netFetch) and shared caches — must never store them. An explicit
  // Cache-Control set by the procedure wins.
  if (!headers.has('Cache-Control')) {
    headers.set('Cache-Control', 'no-store');
  }

  // Only set X-Auth-Required for NorthCX session failures.
  const hasUnauthorizedError = errors.some(
    (error) => error.code === TRPC_ERROR_CODE_UNAUTHORIZED && !isRuntimeError(error),
  );
  if (hasUnauthorizedError) {
    headers.set(AUTH_REQUIRED_HEADER, 'true');
  } else {
    // The failure reason is only meaningful next to a session 401; a public
    // procedure served without a user must not carry it.
    headers.delete(AUTH_FAILURE_HEADER);
  }

  return { headers };
}
