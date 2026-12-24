/**
 * What the agent server sends and takes. Written by apps/agent-server/scripts/gen_app_types.py from the
 * server's own description of its routes: change it there, then run `pnpm agents:types`.
 */

/** Who may use NorthCX, and as what. The key itself is never in here. */
export interface AccessKey {
  active: boolean;
  /** The only agents it is for, if it is limited to some. */
  agents: string[] | null;
  createdAt: number;
  createdBy: string;
  environments: string[] | null;
  expiresAt: number | null;
  id: string;
  lastUsedAt: number | null;
  name: string;
  prefix: string;
  revokedAt: number | null;
  revokedBy: string | null;
  role: string;
}

export interface AccessKeyList {
  keys: AccessKey[];
  roles: Record<string, string[]>;
}

export interface AgentList {
  agents: AgentSummary[];
}

export interface AgentSummary {
  /** Names the exact definition. */
  digest: string | null;
  forcedTopics: string[];
  guardrails: string[];
  id: string;
  inputGuardrails: string[];
  instructions: string;
  maxSteps: number;
  model: string | null;
  outputGuardrails: string[];
  tools: AgentTool[];
  version: number | null;
}

export interface AgentTool {
  /** The action has its own rule that can hold a use of it for a person. */
  approval: boolean;
  description: string;
  name: string;
}

/** Field names here are snake_case, as the route has always sent them. */
export interface Approval {
  agent_id: string;
  created_at: number;
  customer_id: string | null;
  decided_at: number | null;
  decided_by: string | null;
  id: string;
  input: unknown;
  note: string | null;
  reason: string;
  /** What the action returned, once it ran. */
  result: unknown;
  session_id: string;
  /** An approved action goes on to `executing`, then `executed` or `failed`. It becomes `interrupted` when the server stopped before it finished: nobody knows whether it happened until a person looks. */
  state: 'approved' | 'executed' | 'executing' | 'expired' | 'failed' | 'interrupted' | 'pending' | 'rejected';
  tool: string;
  trace_id: string;
}

export interface ApprovalDecision {
  agent_id: string;
  created_at: number;
  customer_id: string | null;
  decided_at: number | null;
  decided_by: string | null;
  id: string;
  input: unknown;
  note: string | null;
  reason: string;
  /** What the action returned, once it ran. */
  result: unknown;
  resume: ApprovalResume;
  session_id: string;
  /** An approved action goes on to `executing`, then `executed` or `failed`. It becomes `interrupted` when the server stopped before it finished: nobody knows whether it happened until a person looks. */
  state: 'approved' | 'executed' | 'executing' | 'expired' | 'failed' | 'interrupted' | 'pending' | 'rejected';
  tool: string;
  trace_id: string;
}

export interface ApprovalList {
  approvals: Approval[];
}

/** How the agent carried on with the customer; `error` when it could not. */
export interface ApprovalResume {
  error?: string | null;
  reply?: string | null;
  status?: string | null;
  traceId?: string | null;
}

export interface Catalog {
  flexibility: string[];
  guardrails: Record<string, unknown>[];
  inputGuardrails: Record<string, unknown>[];
  outputGuardrails: Record<string, unknown>[];
  skills: Record<string, unknown>[];
  tools: CatalogTool[];
}

/** Something an agent can be allowed to do. */
export interface CatalogTool {
  /** The action has its own rule that can hold a use of it for a person. */
  approval: boolean;
  audience: 'customer' | 'staff';
  connection: string | null;
  description: string;
  effect: 'read' | 'write';
  fingerprint: string;
  inputs: string[];
  name: string;
  source: string;
}

export interface Checklist {
  agent: string;
  changes: Record<string, unknown>;
  checks: ChecklistItem[];
  environment: string;
  liveVersion: number | null;
  ready: boolean;
  version: number;
}

export interface ChecklistItem {
  detail: string;
  key: string;
  status: 'fail' | 'info' | 'pass' | 'warn';
  title: string;
}

export interface ConversationErased {
  /** What was deleted, by kind. */
  removed: Record<string, number>;
}

export interface ConversationList {
  conversations: ConversationSummary[];
}

/** A colleague's verdict on one conversation. */
export interface ConversationReview {
  /** What went wrong; empty when the agent was right. */
  failures: string[];
  handoff: 'needed' | 'not_applicable' | 'unneeded';
  note: string;
  reviewedAt: number;
  reviewer: string;
  verdict: 'correct' | 'wrong';
}

/** One conversation in a list. Personal data in the two messages is masked. */
export interface ConversationSummary {
  agentId: string;
  endedAt: number;
  environment: string;
  firstMessage: string;
  handedOff: boolean;
  handoffTriggers: string[];
  language: string | null;
  lastReply: string;
  /** How the agent's last turn ended. */
  lastStatus: string;
  rating: number | null;
  sessionId: string;
  startedAt: number;
  tags: string[];
  traceIds: string[];
  turns: number;
}

export interface DecisionBody {
  approved: boolean;
  by?: string | null;
  note?: string | null;
}

export interface EstimatedCost {
  amount: number;
  basis: string;
  perConversation: number | null;
}

export interface Handoff {
  afterHours: boolean;
  agentId: string;
  createdAt: number;
  customerId: string | null;
  id: string;
  note: string | null;
  queue: string;
  reason: string;
  resolvedAt: number | null;
  resolvedBy: string | null;
  sessionId: string;
  state: string;
  summary: string | null;
  topics: string[];
  traceId: string;
  trigger: string;
}

export interface HandoffFigures {
  byQueue: Record<string, number>;
  byTopic: Record<string, number>;
  byTrigger: Record<string, number>;
  total: number;
}

export interface HandoffList {
  handoffs: Handoff[];
}

export interface HandoffReply {
  messageId: number;
  sent: boolean;
}

/** Seconds. */
export interface Latency {
  p50: number | null;
  /** The slowest 1 in 20 took this long or longer. */
  p95: number | null;
  samples: number;
}

export interface LiveAgent {
  agentId: string;
  digest: string | null;
  environment: string;
  /** Null while the server's own file is used and nothing was ever released. */
  release: Release | null;
  servedFrom: string;
  source: string;
  spec: Record<string, unknown>;
  specYaml: string;
  version: number | null;
}

export interface Me {
  /** The only agents this key is for, if it is limited to some. */
  agents: string[] | null;
  environments: string[] | null;
  keyId: string | null;
  name: string;
  /** The server runs without access keys, so it cannot tell who is asking. */
  openMode: boolean;
  permissions: string[];
  role: string;
  roles: string[];
  serverVersion: string;
  tenant: string;
}

export interface Overview {
  approvalRate: Rate;
  containmentRate: Rate;
  conversations: number;
  errorRate: Rate;
  escalationRate: Rate;
  /** Absent unless the server knows what its AI model costs. */
  estimatedCost?: EstimatedCost | null;
  fallbackModelRate: Rate;
  guardrailBlockRate: Rate;
  guardrails: Record<string, number>;
  handoffs: HandoffFigures;
  latencySeconds: Latency;
  period: Period;
  /** Counts a customer who came back against the agent, where the customer is known. */
  resolutionFirm: ResolutionFirm;
  satisfaction: Satisfaction;
  tokens: TokenUse;
  toolErrorRate: Rate;
  tools: ToolFigures;
  /** There were too many conversations to count them all. */
  truncated: boolean;
  turns: number;
}

export interface Period {
  from: number;
  to: number;
}

export interface PublishBody {
  by?: string | null;
  environment?: string;
  note?: string | null;
  version: number;
}

export interface Rate {
  denominator: number;
  numerator: number;
  /** Null when there is nothing to divide by. */
  value: number | null;
}

export interface Release {
  action: string;
  agentId: string;
  by: string;
  createdAt: number;
  environment: string;
  gate: Record<string, unknown>;
  id: string;
  note: string | null;
  previousVersion: number | null;
  toBaseline: boolean;
  version: number | null;
  versionId: string | null;
}

export interface ReleaseApproved {
  agent: string;
  createdAt: number;
  decidedAt: number | null;
  decidedBy: string | null;
  /** Why it was turned down, or why it could not be released once approved. */
  decisionNote: string | null;
  environment: string;
  id: string;
  /** `publish` releases a version by its number, `promote` whatever the environment before holds. */
  kind: 'promote' | 'publish';
  note: string | null;
  release: Release;
  requestedBy: string;
  status: 'approved' | 'cancelled' | 'failed' | 'pending' | 'rejected';
  version: number | null;
}

/** The answer to a release that needs a second person: nothing is released yet. */
export interface ReleaseHeld {
  agent: string;
  createdAt: number;
  decidedAt: number | null;
  decidedBy: string | null;
  /** Why it was turned down, or why it could not be released once approved. */
  decisionNote: string | null;
  environment: string;
  id: string;
  /** `publish` releases a version by its number, `promote` whatever the environment before holds. */
  kind: 'promote' | 'publish';
  message: string;
  note: string | null;
  requestedBy: string;
  status: 'approved' | 'cancelled' | 'failed' | 'pending' | 'rejected';
  version: number | null;
}

/** A release that one person asked for and a second person decides on. */
export interface ReleaseRequest {
  agent: string;
  createdAt: number;
  decidedAt: number | null;
  decidedBy: string | null;
  /** Why it was turned down, or why it could not be released once approved. */
  decisionNote: string | null;
  environment: string;
  id: string;
  /** `publish` releases a version by its number, `promote` whatever the environment before holds. */
  kind: 'promote' | 'publish';
  note: string | null;
  requestedBy: string;
  status: 'approved' | 'cancelled' | 'failed' | 'pending' | 'rejected';
  version: number | null;
}

export interface ReleaseRequestList {
  requests: ReleaseRequest[];
  /** Environments where a second person has to approve a release. */
  required: string[];
}

export interface ReplyBody {
  by?: string | null;
  text: string;
}

export interface RequestDecisionBody {
  note?: string | null;
}

export interface ResolutionFirm {
  checkable: number;
  denominator: number;
  numerator: number;
  reopened: number;
  /** Null when there is nothing to divide by. */
  value: number | null;
  windowDays: number;
}

export interface ResolveBody {
  by?: string | null;
  note?: string | null;
  returnToAgent?: boolean;
}

export interface RollbackBody {
  by?: string | null;
  environment?: string;
  note?: string | null;
  toVersion?: number | null;
}

export interface Satisfaction {
  average: number | null;
  distribution: Record<string, number>;
  responseRate: Rate;
  responses: number;
}

export interface SettleBody {
  by?: string | null;
  happened: boolean;
  note: string;
}

export interface TagAdded {
  added: boolean;
  sessionId: string;
  tag: string;
  tags: string[];
}

export interface TagRemoved {
  removed: boolean;
  tags: string[];
}

export interface TokenUse {
  modelCalls: number;
  perConversation: number | null;
  total: number;
}

export interface ToolFigures {
  errors: Record<string, number>;
  used: Record<string, number>;
}

export interface Transcript {
  handoffs: TranscriptHandoff[];
  rating: number | null;
  review: ConversationReview | null;
  sessionId: string;
  tags: string[];
  traces: TranscriptTurn[];
  transcript: TranscriptLine[];
}

export interface TranscriptHandoff {
  id: string;
  queue: string;
  reason: string;
  state: string;
  trigger: string;
}

export interface TranscriptLine {
  from: string;
  text: string;
}

export interface TranscriptTurn {
  agentVersion: number | null;
  environment: string;
  id: string;
  startedAt: number | null;
  status: string;
  tools: string[];
}

export interface TryAnswer {
  agent: string;
  events: Record<string, unknown>[];
  message: string;
  note: string;
  reply: string;
  sandbox: boolean;
  status: string;
  testWarnings: string[];
  testYaml: string | null;
  toolsCalled: string[];
}

export interface TryBody {
  history?: TryTurn[];
  message: string;
  spec: Record<string, unknown>;
}

export interface TryTurn {
  role: 'assistant' | 'user';
  text: string;
}

export interface Version {
  agentId: string;
  author: string;
  createdAt: number;
  digest: string;
  /** It has been live before. */
  everReleased: boolean;
  id: string;
  live: boolean;
  note: string | null;
  number: number;
}

export interface VersionBody {
  by?: string | null;
  fromBaseline?: boolean;
  note?: string | null;
  spec?: Record<string, unknown> | null;
  specYaml?: string | null;
}

export interface VersionDetail {
  agentId: string;
  author: string;
  createdAt: number;
  digest: string;
  /** It has been live before. */
  everReleased: boolean;
  id: string;
  live: boolean;
  note: string | null;
  number: number;
  spec: Record<string, unknown>;
  specYaml: string;
}

export interface VersionList {
  versions: Version[];
}
