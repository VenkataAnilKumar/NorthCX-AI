import { useClientDataSWR } from '@/northcx/shared/client';

import { api } from './api';

/** Asks again now and then: somebody new may be waiting for a role. */
export const usePeople = () =>
  useClientDataSWR(['northcx', 'people'], api.people, { refreshInterval: 15_000 });

export const useAccessKeys = () => useClientDataSWR(['northcx', 'accessKeys'], api.accessKeys);
