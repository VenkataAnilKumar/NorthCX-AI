import type { AgentServer, NorthCXAnalytics } from '@northcx/types';

import { DAY, NorthCXClient } from '@/server/northcx/shared/client';

/** What the agent server offers the analytics tab. */
export class AnalyticsApi extends NorthCXClient {
  /** Figures for whole days in UTC, today included, next to those of the same number of days before. */
  analytics = async (days: number, agentId?: string): Promise<NorthCXAnalytics> => {
    const now = Math.floor(Date.now() / 1000);
    const from = now - (now % DAY) - (days - 1) * DAY;
    const get = <T>(path: string, start: number, end: number) => {
      const query = new URLSearchParams({ from: String(start), to: String(end) });
      if (agentId) query.set('agent', agentId);
      return this.request<T>(`/v1/insights/${path}?${query}`);
    };
    const [summary, previous, { points }, gaps] = await Promise.all([
      get<AgentServer.Overview>('overview', from, now),
      // Up to the same time of day, so that a day that has only begun is compared with as much.
      get<AgentServer.Overview>('overview', from - days * DAY, now - days * DAY),
      get<AgentServer.FigureSeries>('timeseries', from, now),
      get<AgentServer.KnowledgeGaps>('gaps', from, now),
    ]);
    return { days: points, gaps, previous, summary };
  };
}
