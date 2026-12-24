import { useClientDataSWR } from '@/northcx/shared/client';

import { api } from './api';

export const useReviewQueue = (filter: { agentId?: string; days: number; reviewed: boolean }) =>
  useClientDataSWR(['northcx', 'reviewQueue', filter], () => api.reviewQueue(filter), {
    keepPreviousData: true,
    refreshInterval: 30_000,
  });

export const useQualityResults = (days: number) =>
  useClientDataSWR(['northcx', 'qualityResults', days], () => api.qualityResults(days), {
    keepPreviousData: true,
  });

export const useScorecard = () => useClientDataSWR(['northcx', 'scorecard'], api.scorecard);

/** Without a conversation, the newest notes on any. */
export const useCoachingNotes = (sessionId?: string) =>
  useClientDataSWR(['northcx', 'coachingNotes', sessionId], () => api.coachingNotes(sessionId));
