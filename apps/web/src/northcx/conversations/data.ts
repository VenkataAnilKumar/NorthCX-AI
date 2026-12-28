import type { NorthCXConversationFilter } from '@northcx/types';

import { useClientDataSWR } from '@/northcx/shared/client';

import { api } from './api';

export const useConversations = (filter: NorthCXConversationFilter) =>
  useClientDataSWR(['northcx', 'conversations', filter], () => api.conversations(filter), {
    keepPreviousData: true,
    refreshInterval: 15_000,
  });
