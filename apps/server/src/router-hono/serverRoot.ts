import path from 'node:path';

export const resolveServerRoot = (
  env: Record<string, string | undefined>,
  defaultRoot: string,
): string => (env.NORTHCX_SERVER_ROOT ? path.resolve(env.NORTHCX_SERVER_ROOT) : defaultRoot);
