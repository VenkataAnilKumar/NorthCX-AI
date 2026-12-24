import { useClientDataSWR } from '@/northcx/shared/client';

import { api } from './api';

export const useAutomation = (id?: string) =>
  useClientDataSWR(id ? ['northcx', 'automation', id] : null, () => api.automation(id!));

export const useAutomationCatalog = () =>
  useClientDataSWR(['northcx', 'automationCatalog'], api.automationCatalog);

export const useAutomationRuns = (id: string) =>
  useClientDataSWR(['northcx', 'automationRuns', id], () => api.automationRuns(id), {
    refreshInterval: 15_000,
  });

export const useAutomationRun = (id: string) =>
  useClientDataSWR(['northcx', 'automationRun', id], () => api.automationRun(id), {
    refreshInterval: (run) =>
      run?.status === 'running' ? 1000 : run?.status === 'waiting' ? 5000 : 0,
  });
