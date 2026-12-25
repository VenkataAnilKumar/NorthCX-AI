import { useClientDataSWR } from '@/northcx/shared/client';

import { api } from './api';

export const useOverview = () =>
  useClientDataSWR(['northcx', 'overview'], api.overview, { refreshInterval: 60_000 });

export const useActions = () => useClientDataSWR(['northcx', 'actions'], api.actions);

/** How often people sent this agent's drafts unchanged. Nothing for an agent that answers by itself. */
export const useDraftSummary = (id?: string) =>
  useClientDataSWR(id ? ['northcx', 'draftSummary', id] : null, () => api.draftSummary(id!));

/** Agents that nobody can reach yet. */
export const useAgentDrafts = () => useClientDataSWR(['northcx', 'agentDrafts'], api.agentDrafts);

export const useAgentTemplates = () =>
  useClientDataSWR(['northcx', 'agentTemplates'], api.agentTemplates);

export const useLiveAgent = (id: string) =>
  useClientDataSWR(['northcx', 'liveAgent', id], () => api.liveAgent(id));

export const useAgentVersions = (id: string) =>
  useClientDataSWR(['northcx', 'agentVersions', id], () => api.agentVersions(id));

export const useAgentVersion = (id: string, version?: number) =>
  useClientDataSWR(version ? ['northcx', 'agentVersion', id, version] : null, () =>
    api.agentVersion(id, version!),
  );

export const useReleaseChecklist = (id: string, version: number) =>
  useClientDataSWR(['northcx', 'releaseChecklist', id, version], () =>
    api.releaseChecklist(id, version),
  );

/** Without an agent, those of every agent that still wait. */
export const useReleaseRequests = (agent?: string) =>
  useClientDataSWR(['northcx', 'releaseRequests', agent], () => api.releaseRequests(agent), {
    refreshInterval: 15_000,
  });
