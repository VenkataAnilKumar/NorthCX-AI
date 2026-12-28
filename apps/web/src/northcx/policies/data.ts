import { useClientDataSWR } from '@/northcx/shared/client';

import { api } from './api';

export const usePolicies = () =>
  useClientDataSWR(['northcx', 'policies'], api.policies, { refreshInterval: 15_000 });

export const usePolicyActions = () =>
  useClientDataSWR(['northcx', 'policyActions'], api.policyActions);
