import type { TraceNameMap } from '@northcx/types';

export const NORTHCX_TRACE_HEADER = 'X-northcx-trace';
export const NORTHCX_TRACE_ID = 'X-northcx-trace-id';
export const NORTHCX_OBSERVATION_ID = 'X-northcx-observation-id';

export interface TracePayload {
  /**
   * if user allow to trace
   */
  enabled?: boolean;
  observationId?: string;
  /**
   * chat session: agentId or groupId
   */
  sessionId?: string;
  tags?: string[];
  /**
   * chat topicId
   */
  topicId?: string;
  traceId?: string;
  traceName?: TraceNameMap;
  /**
   * user uuid
   */
  userId?: string;
}
