import type { NorthCXDraft } from '@northcx/types';
import { useMemo } from 'react';

import { sharedApi } from './api';
import { mutate, useClientDataSWR } from './client';
import { buildQueue } from './queue';

const REFRESH = { refreshInterval: 5000 };

/** Asks again while somebody waits for a role, so that their page opens by itself. */
export const useNorthCXStatus = () =>
  useClientDataSWR(['northcx', 'status'], sharedApi.status, {
    refreshInterval: (status) => (status?.signIn && !status.connected ? 5000 : 0),
  });

/** After a deletion: takes what this browser still holds from NorthCX away, and loads what is on screen again. */
export const forgetLoaded = () =>
  mutate((key) => Array.isArray(key) && key[0] === 'northcx' && key[1] !== 'status', undefined);

/** What this person's role lets them do. */
export const useCan = (permission: string) =>
  useNorthCXStatus().data?.permissions.includes(permission) ?? false;

const NO_DRAFTS: NorthCXDraft[] = [];

export const useQueue = () => {
  const approvals = useClientDataSWR(['northcx', 'approvals'], sharedApi.approvals, REFRESH);
  const handoffs = useClientDataSWR(['northcx', 'handoffs'], sharedApi.handoffs, REFRESH);
  // NorthCX shows drafts only to people who may send them.
  const canReview = useCan('shadow:review');
  const drafts = useClientDataSWR(
    canReview ? ['northcx', 'drafts'] : null,
    sharedApi.drafts,
    REFRESH,
  );
  const written = canReview ? drafts.data : NO_DRAFTS;

  const items = useMemo(
    () =>
      approvals.data &&
      handoffs.data &&
      written &&
      buildQueue(approvals.data, handoffs.data, written),
    [approvals.data, handoffs.data, written],
  );
  return {
    error: approvals.error ?? handoffs.error ?? drafts.error,
    items,
    refresh: () => Promise.all([approvals.mutate(), handoffs.mutate(), drafts.mutate()]),
  };
};

export const useConversation = (sessionId: string) =>
  useClientDataSWR(
    ['northcx', 'conversation', sessionId],
    () => sharedApi.conversation(sessionId),
    REFRESH,
  );

/** Every agent that is live, also the ones that work for the team. */
export const useAgents = () => useClientDataSWR(['northcx', 'agents'], sharedApi.agents);

/** Only the live agents that answer customers. */
export const useCustomerAgents = () => {
  const { data, error } = useAgents();
  return {
    data: useMemo(() => data?.filter(({ audience }) => audience === 'customer'), [data]),
    error,
  };
};

export const useAutomations = () =>
  useClientDataSWR(['northcx', 'automations'], sharedApi.automations, {
    refreshInterval: 15_000,
  });

export const useTests = () => useClientDataSWR(['northcx', 'tests'], sharedApi.tests);
