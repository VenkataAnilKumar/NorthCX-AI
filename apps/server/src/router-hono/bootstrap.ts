import { register } from '@northcx/observability-otel/node';

import { version } from '../../../../package.json';
import { installFetchDataCache } from '../utils/fetchDataCache';

type Env = Record<string, string | undefined>;

const runInBackground = (label: string, work: () => Promise<unknown>) => {
  void work().catch((error: unknown) => {
    console.error(`[bootstrap] ${label} failed:`, error);
  });
};

export const bootstrapServer = async (
  env: Env = process.env,
  { registerTelemetry }: { registerTelemetry?: () => Promise<void> } = {},
) => {
  installFetchDataCache();

  const isDev = env.NODE_ENV !== 'production';
  if (isDev) await import('@/libs/debug-file-logger');

  // The in-process job driver forgets its running set on restart.
  if (env.DATABASE_URL) {
    runInBackground('resuming agent-transfer jobs', async () => {
      const [{ getServerDB }, { resumePendingAgentTransferJobs }] = await Promise.all([
        import('@northcx/database'),
        import('@/business/server/agent-transfer/jobRunner'),
      ]);
      await resumePendingAgentTransferJobs(await getServerDB());
    });
  }

  if (isDev && !env.ENABLE_TELEMETRY_IN_DEV) return;
  if (!env.ENABLE_TELEMETRY) return;

  if (registerTelemetry) return registerTelemetry();

  register({ version });
};
