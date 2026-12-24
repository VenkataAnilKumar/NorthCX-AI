import { useClientDataSWR } from '@/northcx/shared/client';

import { api } from './api';

export const useCosts = (days: number) =>
  useClientDataSWR(['northcx', 'costs', days], () => api.costs(days), {
    keepPreviousData: true,
    refreshInterval: 30_000,
  });
