/** An approved action goes on to `executing`, then `executed` or `failed`. */
export type NorthCXApprovalState =
  'approved' | 'executed' | 'executing' | 'expired' | 'failed' | 'pending' | 'rejected';

export interface NorthCXApproval {
  agent_id: string | null;
  created_at: number;
  customer_id: string | null;
  decided_at: number | null;
  decided_by: string | null;
  id: string;
  input: Record<string, unknown>;
  note: string | null;
  reason: string;
  /** What the action returned, once it ran. */
  result?: unknown;
  session_id: string;
  state: NorthCXApprovalState | (string & {});
  tool: string;
}

export interface NorthCXDecision extends NorthCXApproval {
  /** How the agent carried on with the customer; `error` when it could not. */
  resume: { error?: string; reply?: string; status?: string; traceId?: string };
}

export interface NorthCXHandoff {
  agentId: string | null;
  createdAt: number;
  customerId: string | null;
  id: string;
  note: string | null;
  queue: string | null;
  reason: string;
  resolvedAt: number | null;
  resolvedBy: string | null;
  sessionId: string;
  state: string;
  summary: string | null;
  topics: string[];
}

/** What a search can narrow by. NorthCX looks at the last 30 days unless told otherwise. */
export interface NorthCXConversationFilter {
  agentId?: string;
  days?: number;
  handedOff?: boolean;
  /** Words the customer or the agent used. */
  q?: string;
  status?: string;
  tag?: string;
}

/** One conversation in a list. NorthCX masks personal data in the two messages. */
export interface NorthCXConversationSummary {
  agentId: string | null;
  endedAt: number;
  firstMessage: string;
  handedOff: boolean;
  /** How the agent's last turn ended. */
  lastStatus: string;
  rating: number | null;
  sessionId: string;
  startedAt: number;
  tags: string[];
  turns: number;
}

export interface NorthCXConversation {
  handoffs: { id: string; reason: string; state: string }[];
  rating: number | null;
  sessionId: string;
  tags: string[];
  traces: { id: string; startedAt: number | null; status: string; tools: string[] }[];
  transcript: { from: string; text: string }[];
}

export interface NorthCXAgent {
  forcedTopics: string[];
  id: string;
  instructions: string;
  tools: { approval: boolean; description: string; name: string }[];
  version: number | null;
}

export interface NorthCXRate {
  denominator: number;
  numerator: number;
  value: number | null;
}

export interface NorthCXOverview {
  approvalRate: NorthCXRate;
  containmentRate: NorthCXRate;
  conversations: number;
  period: { from: number; to: number };
  toolErrorRate: NorthCXRate;
}

export interface NorthCXStatus {
  /** The operator has set NORTHCX_API_URL. */
  configured: boolean;
  /** This person has saved an access key that NorthCX accepts. */
  connected: boolean;
  name?: string;
  permissions: string[];
}
