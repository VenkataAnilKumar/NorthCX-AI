import type {
  NorthCXAuditFilter,
  NorthCXAuditPage,
  NorthCXConversationFilter,
} from '@northcx/types';
import { useMemo } from 'react';
import useSWRInfinite from 'swr/infinite';

import { mutate, useClientDataSWR } from '@/libs/swr';
import { northcxService } from '@/services/northcx';

import { buildQueue } from './helpers/format';
import { isReading } from './helpers/knowledge';

const REFRESH = { refreshInterval: 5000 };

export const useNorthCXStatus = () =>
  useClientDataSWR(['northcx', 'status'], northcxService.status);

/** After a deletion: takes what this browser still holds from NorthCX away, and loads what is on screen again. */
export const forgetLoaded = () =>
  mutate((key) => Array.isArray(key) && key[0] === 'northcx' && key[1] !== 'status', undefined);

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

export const useAccessKeys = () =>
  useClientDataSWR(['northcx', 'accessKeys'], northcxService.accessKeys);

/** The audit log, a page at a time: each page starts after the last entry of the one before. */
export const useAuditLog = (filter: NorthCXAuditFilter) =>
  useSWRInfinite(
    (_, previous: NorthCXAuditPage | null) =>
      previous && !previous.more
        ? null
        : (['northcx', 'auditLog', filter, previous?.entries.at(-1)?.id] as const),
    ([, , wanted, before]) => northcxService.auditLog({ ...wanted, before }),
    { keepPreviousData: true, revalidateOnFocus: false },
  );

export const useAuditNames = () =>
  useClientDataSWR(['northcx', 'auditNames'], northcxService.auditNames);

export const useOverview = () =>
  useClientDataSWR(['northcx', 'overview'], northcxService.overview, { refreshInterval: 60_000 });

export const useReviewQueue = (filter: { agentId?: string; days: number; reviewed: boolean }) =>
  useClientDataSWR(['northcx', 'reviewQueue', filter], () => northcxService.reviewQueue(filter), {
    keepPreviousData: true,
    refreshInterval: 30_000,
  });

export const useQualityResults = (days: number) =>
  useClientDataSWR(['northcx', 'qualityResults', days], () => northcxService.qualityResults(days), {
    keepPreviousData: true,
  });

export const useAnalytics = (days: number, agentId?: string) =>
  useClientDataSWR(
    ['northcx', 'analytics', days, agentId],
    () => northcxService.analytics(days, agentId),
    { keepPreviousData: true },
  );

export const useScorecard = () =>
  useClientDataSWR(['northcx', 'scorecard'], northcxService.scorecard);

export const useAutomations = () =>
  useClientDataSWR(['northcx', 'automations'], northcxService.automations, {
    refreshInterval: 15_000,
  });

export const useAutomation = (id?: string) =>
  useClientDataSWR(id ? ['northcx', 'automation', id] : null, () => northcxService.automation(id!));

export const useAutomationCatalog = () =>
  useClientDataSWR(['northcx', 'automationCatalog'], northcxService.automationCatalog);

export const useAutomationRuns = (id: string) =>
  useClientDataSWR(['northcx', 'automationRuns', id], () => northcxService.automationRuns(id), {
    refreshInterval: 15_000,
  });

export const useAutomationRun = (id: string) =>
  useClientDataSWR(['northcx', 'automationRun', id], () => northcxService.automationRun(id), {
    refreshInterval: (run) =>
      run?.status === 'running' ? 1000 : run?.status === 'waiting' ? 5000 : 0,
  });

export const useActions = () => useClientDataSWR(['northcx', 'actions'], northcxService.actions);

export const useLiveAgent = (id: string) =>
  useClientDataSWR(['northcx', 'liveAgent', id], () => northcxService.liveAgent(id));

export const useAgentVersions = (id: string) =>
  useClientDataSWR(['northcx', 'agentVersions', id], () => northcxService.agentVersions(id));

export const useAgentVersion = (id: string, version?: number) =>
  useClientDataSWR(version ? ['northcx', 'agentVersion', id, version] : null, () =>
    northcxService.agentVersion(id, version!),
  );

export const useReleaseChecklist = (id: string, version: number) =>
  useClientDataSWR(['northcx', 'releaseChecklist', id, version], () =>
    northcxService.releaseChecklist(id, version),
  );

/** Without an agent, those of every agent that still wait. */
export const useReleaseRequests = (agent?: string) =>
  useClientDataSWR(
    ['northcx', 'releaseRequests', agent],
    () => northcxService.releaseRequests(agent),
    { refreshInterval: 15_000 },
  );

export const useTests = () => useClientDataSWR(['northcx', 'tests'], northcxService.tests);

export const useTest = (name: string) =>
  useClientDataSWR(['northcx', 'test', name], () => northcxService.test(name));

export const useTestRuns = () => useClientDataSWR(['northcx', 'testRuns'], northcxService.testRuns);

/** A finished run never changes. */
export const useTestRun = (id: string) =>
  useClientDataSWR(['northcx', 'testRun', id], () => northcxService.testRun(id), {
    revalidateIfStale: false,
    revalidateOnFocus: false,
  });

/** Without a conversation, the newest notes on any. */
export const useCoachingNotes = (sessionId?: string) =>
  useClientDataSWR(['northcx', 'coachingNotes', sessionId], () =>
    northcxService.coachingNotes(sessionId),
  );

export const useKnowledgeSources = () =>
  useClientDataSWR(['northcx', 'knowledgeSources'], northcxService.knowledgeSources);

/** Documents arrive while a website is being read, so the list then refreshes more often. */
export const useDocuments = (filter: { sourceId?: string; stale?: boolean }, reading: boolean) =>
  useClientDataSWR(['northcx', 'documents', filter], () => northcxService.documents(filter), {
    keepPreviousData: true,
    refreshInterval: reading ? 3000 : 30_000,
  });

export const useDocument = (sourceId: string, externalId: string) =>
  useClientDataSWR(['northcx', 'document', sourceId, externalId], () =>
    northcxService.document(sourceId, externalId),
  );

export const useWebsites = () =>
  useClientDataSWR(['northcx', 'websites'], northcxService.websites, {
    refreshInterval: (data) => (data?.crawls.some(isReading) ? 3000 : 30_000),
  });

export const useKnowledgeSearch = (question: string, sourceId?: string) =>
  useClientDataSWR(question ? ['northcx', 'knowledgeSearch', question, sourceId] : null, () =>
    northcxService.searchKnowledge(question, sourceId),
  );

export const useSearchIndex = () =>
  useClientDataSWR(['northcx', 'searchIndex'], northcxService.searchIndex);

export const useCustomersEnabled = () =>
  useClientDataSWR(['northcx', 'customersEnabled'], northcxService.customersEnabled);
