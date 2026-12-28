import { useClientDataSWR } from '@/northcx/shared/client';

import { api } from './api';

export const useTest = (name: string) =>
  useClientDataSWR(['northcx', 'test', name], () => api.test(name));

export const useTestRuns = () => useClientDataSWR(['northcx', 'testRuns'], api.testRuns);

/** A finished run never changes. */
export const useTestRun = (id: string) =>
  useClientDataSWR(['northcx', 'testRun', id], () => api.testRun(id), {
    revalidateIfStale: false,
    revalidateOnFocus: false,
  });
