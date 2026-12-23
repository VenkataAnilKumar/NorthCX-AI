import type { NorthCXConversationFilter } from '@lobechat/types';
import { useMemo } from 'react';

import { useClientDataSWR } from '@/libs/swr';
import { northcxService } from '@/services/northcx';

import { buildQueue } from './format';

const REFRESH = { refreshInterval: 5000 };

export const useNorthCXStatus = () =>
  useClientDataSWR(['northcx', 'status'], northcxService.status);

/** What this person's access key lets them do. */
export const useCan = (permission: string) =>
  useNorthCXStatus().data?.permissions.includes(permission) ?? false;

export const useQueue = () => {
  const approvals = useClientDataSWR(['northcx', 'approvals'], northcxService.approvals, REFRESH);
  const handoffs = useClientDataSWR(['northcx', 'handoffs'], northcxService.handoffs, REFRESH);

  const items = useMemo(
    () => approvals.data && handoffs.data && buildQueue(approvals.data, handoffs.data),
    [approvals.data, handoffs.data],
  );
  return {
    error: approvals.error ?? handoffs.error,
    items,
    refresh: () => Promise.all([approvals.mutate(), handoffs.mutate()]),
  };
};

export const useConversation = (sessionId: string) =>
  useClientDataSWR(
    ['northcx', 'conversation', sessionId],
    () => northcxService.conversation(sessionId),
    REFRESH,
  );

export const useConversations = (filter: NorthCXConversationFilter) =>
  useClientDataSWR(
    ['northcx', 'conversations', filter],
    () => northcxService.conversations(filter),
    { keepPreviousData: true, refreshInterval: 15_000 },
  );

export const useCustomerAgents = () =>
  useClientDataSWR(['northcx', 'agents'], northcxService.agents);

export const useOverview = () =>
  useClientDataSWR(['northcx', 'overview'], northcxService.overview, { refreshInterval: 60_000 });
