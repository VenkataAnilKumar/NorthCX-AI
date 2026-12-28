import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  analytics: (days: number, agentId?: string) =>
    lambdaClient.northcx.analytics.query({ agentId, days }),
};
