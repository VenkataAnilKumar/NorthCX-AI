import { referenceHeader } from '@/server/northcx/shared/client';
import { findConnection } from '@/server/northcx/shared/procedures';
import { checkAuth } from '@/server/routeHandlers/middleware/auth';

const refuse = (status: number) => new Response(null, { status });

/**
 * Passes the agent server's live updates on to this person's browser, with their own pass or access key.
 * They only say which list changed. Whenever this fails, the screens still ask every few seconds.
 */
export const GET = checkAuth(async (req, { serverDB, userId }) => {
  const { baseUrl, key } = await findConnection(serverDB, userId);
  if (!baseUrl || !key) return refuse(404);

  let upstream: Response;
  try {
    upstream = await fetch(new URL('/v1/live', baseUrl), {
      headers: { Authorization: `Bearer ${key}`, ...referenceHeader() },
      redirect: 'error',
      signal: req.signal,
    });
  } catch {
    return refuse(503);
  }
  if (!upstream.ok) {
    await upstream.body?.cancel();
    return refuse(503);
  }
  return new Response(upstream.body, {
    headers: {
      'Cache-Control': 'no-store, no-transform',
      'Content-Type': 'text/event-stream',
      'X-Accel-Buffering': 'no',
    },
  });
});
