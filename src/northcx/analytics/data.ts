import { useClientDataSWR } from '@/northcx/shared/client';

import { api } from './api';

export const useAnalytics = (days: number, agentId?: string) =>
  useClientDataSWR(['northcx', 'analytics', days, agentId], () => api.analytics(days, agentId), {
    keepPreviousData: true,
  });
