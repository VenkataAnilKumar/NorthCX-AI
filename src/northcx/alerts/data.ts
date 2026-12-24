import { useClientDataSWR } from '@/northcx/shared/client';

import { api } from './api';

export const useAlerts = () =>
  useClientDataSWR(['northcx', 'alerts'], api.alerts, { refreshInterval: 30_000 });
