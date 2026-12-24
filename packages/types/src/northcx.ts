/**
 * An approved action goes on to `executing`, then `executed` or `failed`. It becomes `interrupted`
 * when the server stopped before it finished: nobody knows whether it happened until a person looks.
 */
export type NorthCXApprovalState =
  | 'approved'
  | 'executed'
  | 'executing'
  | 'expired'
  | 'failed'
  | 'interrupted'
  | 'pending'
  | 'rejected';

export interface NorthCXApproval {
  agent_id: string | null;
  created_at: number;
  /** A one-way short name. The customer's own identifier stays on the server. */
  customerRef: string | null;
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
  /** A one-way short name. The customer's own identifier stays on the server. */
  customerRef: string | null;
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
  review: NorthCXReview | null;
  sessionId: string;
  tags: string[];
  traces: { id: string; startedAt: number | null; status: string; tools: string[] }[];
  transcript: { from: string; text: string }[];
}

export interface NorthCXAgent {
  /** Names the exact definition. */
  digest: string;
  forcedTopics: string[];
  id: string;
  instructions: string;
  tools: { approval: boolean; description: string; name: string }[];
  version: number | null;
}

/** A group of documents, for example a help centre. */
export interface NorthCXKnowledgeSource {
  createdAt: number;
  id: string;
  name: string;
  /** Days after which its documents count as out of date; `null` for never. */
  staleAfterDays: number | null;
}

export interface NorthCXKnowledgeDocument {
  /** How many passages agents can find in it. */
  chunks: number;
  /** Unique within its source. */
  externalId: string;
  id: string;
  ingestedAt: number;
  sourceId: string;
  /** When its content was last known to be right, if anyone said so. */
  sourceUpdatedAt: number | null;
  stale: boolean;
  title: string;
  url: string | null;
}

export interface NorthCXKnowledgeDocumentText extends NorthCXKnowledgeDocument {
  text: string;
  /** Saved before NorthCX kept originals, so the text was put together from its passages. */
  textRebuilt: boolean;
}

export type NorthCXSaveStatus = 'created' | 'unchanged' | 'updated';

export interface NorthCXPassage {
  documentId: string;
  section: string;
  sourceId: string;
  stale: boolean;
  text: string;
  title: string;
  updatedAt: number;
  url: string | null;
}

/** One reading of a website into a source. */
export interface NorthCXCrawl {
  created: number;
  fetched: number;
  finishedAt: number | null;
  host: string;
  jobId: string;
  message: string | null;
  pruned: number;
  /** Reason → number of pages. */
  skipped: Record<string, number>;
  sourceId: string;
  startedAt: number;
  state: string;
  unchanged: number;
  updated: number;
}

export interface NorthCXCrawlSchedule {
  enabled: boolean;
  everyHours: number;
  id: string;
  lastResult: string | null;
  nextRun: number;
  sourceId: string;
  url: string;
}

export interface NorthCXWebsites {
  crawls: NorthCXCrawl[];
  /** The operator has listed websites NorthCX may read. */
  enabled: boolean;
  schedules: NorthCXCrawlSchedule[];
}

export interface NorthCXWebsiteSettings {
  /** Path prefixes, such as `/help/`. Empty reads every page. */
  includePaths: string[];
  maxPages: number;
  /** Remove documents whose page no longer exists. */
  prune: boolean;
  url: string;
}

/** Whether search also matches by meaning, or by words alone. */
export interface NorthCXSearchIndex {
  enabled: boolean;
  lastError?: string | null;
  /** Passages still being prepared. */
  pending?: number;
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
  /** Absent unless the server knows what its AI model costs. */
  estimatedCost?: { amount: number };
  guardrails: Record<string, number>;
  handoffs: { byTrigger: Record<string, number>; total: number };
  /** Seconds. The slowest 1 in 20 took `p95` or longer. */
  latencySeconds: { p50: number | null; p95: number | null };
  period: { from: number; to: number };
  /** Counts a customer who came back against the agent, where the customer is known. */
  resolutionFirm: NorthCXRate & { windowDays: number };
  satisfaction: { average: number | null; responses: number };
  tokens: { modelCalls: number; total: number };
  tools: { errors: Record<string, number>; used: Record<string, number> };
  /** There were too many conversations to count them all. */
  truncated: boolean;
}

export interface NorthCXDay {
  conversations: number;
  errors: number;
  /** Midnight UTC, in seconds since 1970. */
  start: number;
  turns: number;
}

export interface NorthCXAnalytics {
  days: NorthCXDay[];
  /** What customers asked for in vain. Personal data in it is masked. */
  gaps: {
    messagesBeforeHandoff: { count: number; message: string }[];
    unansweredSearches: { count: number; query: string }[];
  };
  /** The period of the same length just before. */
  previous: NorthCXOverview;
  summary: NorthCXOverview;
}

/** Who may use NorthCX, and as what. The key itself is never in here. */
export interface NorthCXAccessKey {
  active: boolean;
  /** The only agents it is for, if it is limited to some. */
  agents: string[] | null;
  createdAt: number;
  createdBy: string;
  environments: string[] | null;
  expiresAt: number | null;
  id: string;
  lastUsedAt: number | null;
  /** The key of the person who asks. */
  mine: boolean;
  name: string;
  revokedAt: number | null;
  revokedBy: string | null;
  role: string;
}

export interface NorthCXAccessKeyInput {
  /** Without it the key works until someone removes it. */
  expiresInDays?: number;
  name: string;
  role: string;
}

/** `secret` is the key to hand over. NorthCX cannot show it a second time. */
export interface NorthCXNewAccessKey {
  id: string;
  name: string;
  secret: string;
}

/** One thing someone did, or tried to. It never holds what a customer said. */
export interface NorthCXAuditEntry {
  action: string;
  actor: string;
  at: number;
  detail: Record<string, unknown>;
  id: number;
  keyId: string | null;
  outcome: string;
  role: string;
  target: string;
}

export interface NorthCXAuditFilter {
  action?: string;
  actor?: string;
}

export interface NorthCXAuditPage {
  entries: NorthCXAuditEntry[];
  /** There are older ones. */
  more: boolean;
}

/** Whether every entry is as it was written. */
export interface NorthCXAuditCheck {
  brokenAt?: number | null;
  checked?: number;
  ok: boolean;
}

export interface NorthCXStatus {
  /** The operator has set NORTHCX_API_URL. */
  configured: boolean;
  /** This person has saved an access key that NorthCX accepts. */
  connected: boolean;
  name?: string;
  permissions: string[];
}

/** Names a customer by the company's own identifier, or as the customer of a conversation. */
export type NorthCXCustomerTarget = { customerId: string } | { sessionId: string };

/** What was deleted with a customer. */
export interface NorthCXErasure {
  removed: Record<string, number>;
  sessions: number;
}

/** A conversation of one customer. Personal data in it is masked. */
export interface NorthCXCustomerConversation {
  agentId: string;
  channel: string | null;
  endedAt: number;
  firstMessage: string;
  handedOff: boolean;
  lastStatus: string;
  rating: number | null;
  /** A colleague's verdict on the conversation, if there is one. */
  review: string | null;
  sessionId: string;
  startedAt: number;
  turns: number;
}

/** Something agents remember about a customer and may use. */
export interface NorthCXCustomerFact {
  addedBy: string;
  createdAt: number;
  id: string;
  text: string;
}

export interface NorthCXCustomerNote {
  author: string;
  createdAt: number;
  id: string;
  note: string;
}

export interface NorthCXCustomer {
  facts: NorthCXCustomerFact[];
  /** Masked where it holds personal data, such as an email address. */
  id: string;
  idMasked: boolean;
  notes: NorthCXCustomerNote[];
  /** A one-way code; NorthCX's audit log uses it instead of the identifier. */
  ref: string;
  satisfaction: { average: number | null; handedOff: number; rated: number };
  /** Every conversation, including those older than the timeline goes back. */
  sessions: number;
  timeline: NorthCXCustomerConversation[];
  /** The timeline leaves out older conversations within its window. */
  truncated: boolean;
  windowDays: number;
}

/** A conversation that mentions an order number. */
export interface NorthCXOrderMatch {
  agentId: string;
  /** `null` when nobody knows who the customer was. */
  customerRef: string | null;
  firstMessage: string;
  sessionId: string;
  startedAt: number;
}

export interface NorthCXOrderMatches {
  matches: NorthCXOrderMatch[];
  /** NorthCX could not look through every conversation. */
  truncated: boolean;
  windowDays: number;
}

/** A colleague's verdict on one conversation. */
export interface NorthCXReviewInput {
  /** What went wrong; empty when the agent was right. */
  failures: string[];
  handoff: 'needed' | 'not_applicable' | 'unneeded';
  note: string;
  verdict: 'correct' | 'wrong';
}

export interface NorthCXReview extends NorthCXReviewInput {
  reviewedAt: number;
  reviewer: string;
}

/** A conversation worth a person's look, and why. */
export interface NorthCXReviewItem {
  agentId: string;
  endedAt: number;
  firstMessage: string;
  reasons: string[];
  review: NorthCXReview | null;
  sessionId: string;
}

export interface NorthCXQualityResults {
  /** How far the automatic score agrees with people's reviews. */
  calibration: {
    agreement: NorthCXRate;
    compared: number;
    disagreements: { score: number; sessionId: string; verdict: string }[];
    /** The same for opinions asked of the AI model. */
    model: { agreement: NorthCXRate; compared: number; judged: number };
  };
  reviews: {
    correctRate: NorthCXRate;
    escalationCorrectness: NorthCXRate;
    failuresByKind: Record<string, number>;
    reviewed: number;
  };
  scores: {
    averageScore: number | null;
    byAgent: { agent: string; average: number; scored: number }[];
    byCheck: { failed: number; id: string; label: string; passed: number }[];
    conversations: number;
    lowest: {
      agentId: string;
      criteria: { id: string; label: string; reason: string | null; result: string }[];
      score: number;
      sessionId: string;
      startedAt: number;
    }[];
    passMark: number;
    passRate: NorthCXRate;
    scored: number;
    /** There were more conversations than NorthCX scores at once. */
    truncated: boolean;
  };
}

/** One rule of the scorecard, checked against what NorthCX recorded. */
export interface NorthCXRule {
  check: string;
  id: string;
  label: string;
  /** The rating or number of messages, for the checks that need one. */
  n?: number;
  phrases?: string[];
  weight: number;
}

export interface NorthCXScorecardInput {
  criteria: NorthCXRule[];
  passMark: number;
  /** Share of other conversations also sent for review, 0 to 1. */
  sample: number;
}

export interface NorthCXScorecard extends NorthCXScorecardInput {
  isDefault: boolean;
  version: number;
}

/** What the AI model thinks of a conversation. */
export interface NorthCXOpinion {
  reason: string;
  verdict: 'good' | 'poor';
}

export interface NorthCXCoachingNote {
  /** The person or agent the note is for. */
  about: string;
  author: string;
  createdAt: number;
  id: string;
  note: string;
  sessionId: string;
}

/** One step of a test. NorthCX defines the format; the app only reads and writes the parts it has a control for. */
export type NorthCXTestStep = Record<string, unknown>;

export interface NorthCXTestDefinition {
  [key: string]: unknown;
  agent: string;
  description?: string;
  /** Checks over the whole conversation. */
  expect?: Record<string, unknown>;
  /** The AI's recorded replies. Without them, only a real or demo model can run the test. */
  model?: unknown[];
  name: string;
  required?: boolean;
  turns: NorthCXTestStep[];
}

export interface NorthCXTest {
  definition: NorthCXTestDefinition;
  editable: boolean;
  name: string;
  required: boolean;
  source: 'file' | 'managed';
  updatedAt: number | null;
  updatedBy: string | null;
}

export type NorthCXTestMode = 'demo' | 'live' | 'scripted';

export interface NorthCXTestRequest {
  agent: string;
  mode: NorthCXTestMode;
  /** Only tests whose name holds this. */
  only?: string;
  /** Without one, the version customers get now. */
  version?: number;
}

export interface NorthCXTestSummary {
  agent: string;
  description: string;
  /** The newest result, if one of the latest runs holds one. */
  latest?: {
    at: number;
    mode: NorthCXTestMode;
    passed: boolean;
    runId: string;
    /** Neither the test nor the agent has changed since. */
    upToDate: boolean;
  };
  name: string;
  required: boolean;
}

export interface NorthCXReleaseCheck {
  agent: string;
  covered: number;
  reasons: string[];
  required: number;
  satisfied: boolean;
}

export interface NorthCXTests {
  canSave: boolean;
  checks: NorthCXReleaseCheck[];
  modes: NorthCXTestMode[];
  tests: NorthCXTestSummary[];
}

export interface NorthCXTestFailure {
  actual: unknown;
  check: string;
  expected: unknown;
  where: string;
}

export interface NorthCXTestResult {
  agent: string;
  agent_digest: string | null;
  name: string;
  notes: string[];
  passed: boolean;
  required: boolean;
  scenario_digest: string;
  /** A test may be repeated when a real model runs it. */
  trials: { failures: NorthCXTestFailure[]; passed: boolean }[];
}

export interface NorthCXTestRunSummary {
  counts: { failed: number; passed: number; total: number };
  createdAt: number;
  id: string;
  mode: NorthCXTestMode;
  passed: boolean;
}

export interface NorthCXTestRun extends NorthCXTestRunSummary {
  results: NorthCXTestResult[];
}

/** A test made from a real conversation, for a person to check before saving. */
export interface NorthCXTestDraft {
  scenario: NorthCXTestDefinition;
  warnings: string[];
}

/** An agent's definition. NorthCX defines the format; the app only changes the parts it has a control for. */
export interface NorthCXAgentSpec {
  [key: string]: unknown;
  /** Actions whose every use waits for a person, on top of any rule the action has. */
  approvals?: { always?: string[] };
  audience?: 'customer' | 'staff';
  forced_handoff?: { name: string }[];
  id: string;
  instructions: string;
  tools: string[];
}

export interface NorthCXAgentVersion {
  author: string;
  createdAt: number;
  /** It has been live before. */
  everReleased: boolean;
  live: boolean;
  note: string | null;
  number: number;
}

export interface NorthCXAgentVersionDetail extends NorthCXAgentVersion {
  spec: NorthCXAgentSpec;
}

export interface NorthCXLiveAgent {
  /** Absent while the server's own file is used and nothing was ever released. */
  release: { by: string; createdAt: number; previousVersion: number | null } | null;
  spec: NorthCXAgentSpec;
  /** Null when the server's own file is what customers get. */
  version: number | null;
}

/** Something an agent can be allowed to do. */
export interface NorthCXAction {
  /** The action has its own rule that can hold a use of it for a person. */
  approval: boolean;
  audience: 'customer' | 'staff';
  description: string;
  effect: 'read' | 'write';
  name: string;
}

export interface NorthCXChecklist {
  checks: {
    detail: string;
    key: string;
    status: 'fail' | 'info' | 'pass' | 'warn';
    title: string;
  }[];
  ready: boolean;
}

/** What comes of asking for a release. */
export interface NorthCXReleaseOutcome {
  /** Nothing is released yet: a second person has to approve it first. */
  waiting: boolean;
}

/** A release that one person asked for and a second person decides on. */
export interface NorthCXReleaseRequest {
  agent: string;
  createdAt: number;
  /** Why it was turned down, or why it could not be released once approved. */
  decisionNote: string | null;
  environment: 'dev' | 'production' | 'staging';
  id: string;
  /** This person asked for it, so somebody else has to approve it. */
  mine: boolean;
  /** Null when this person may not see whose key asked. */
  requestedBy: string | null;
  status: 'approved' | 'cancelled' | 'failed' | 'pending' | 'rejected';
  version: number;
}

export interface NorthCXReleaseRequests {
  requests: NorthCXReleaseRequest[];
  /** Environments where NorthCX wants a second person to approve a release. */
  secondPerson: string[];
}

export type NorthCXReleaseDecision = 'approve' | 'cancel' | 'reject';

export interface NorthCXTryTurn {
  role: 'assistant' | 'user';
  text: string;
}

export interface NorthCXTryAnswer {
  reply: string;
  status: string;
  toolsCalled: string[];
}

/** One step of an automation. What else it holds depends on its kind. */
export interface NorthCXAutomationStep {
  [setting: string]: unknown;
  id: string;
  kind: string;
}

export interface NorthCXAutomationTrigger {
  event?: string;
  everyHours?: number;
  type: 'event' | 'manual' | 'schedule' | 'webhook';
  /** A condition on what the trigger brings with it. */
  when?: string;
}

export interface NorthCXAutomationDefinition {
  description?: string;
  id: string;
  limits?: { maxSeconds: number };
  name: string;
  steps: NorthCXAutomationStep[];
  trigger: NorthCXAutomationTrigger;
}

export type NorthCXAutomationStatus =
  'draft' | 'proposed' | 'published' | 'rejected' | 'retired' | 'superseded';

export interface NorthCXAutomationRun {
  automationId: string;
  /** Who started it: a person's name, or what triggered it. */
  by: string;
  endedAt: number | null;
  error: string | null;
  id: string;
  startedAt: number;
  status: 'failed' | 'rejected' | 'running' | 'stopped' | 'succeeded' | 'timed_out' | 'waiting';
  steps: {
    ask?: string;
    decidedBy?: string;
    error?: string;
    id: string;
    kind: string;
    note?: string;
    output?: string;
    status: string;
    /** What a branch did: `continue`, `stop` or `skip 2`. */
    took?: string;
  }[];
  trigger: string;
  version: number;
  /** Set while the run waits for a person to answer. */
  waiting: {
    approver: { group?: string; role?: string } | null;
    ask: string;
    /** The start of the result the person is asked about. */
    preview: string;
    until: number;
  } | null;
}

/** An automation, by its newest version. An earlier version may be the one that runs. */
export interface NorthCXAutomation {
  /** Why the newest version was approved or not. */
  decisionNote: string | null;
  id: string;
  lastRun: NorthCXAutomationRun | null;
  name: string;
  nextRun: number | null;
  paused: boolean;
  status: NorthCXAutomationStatus;
  trigger: NorthCXAutomationTrigger;
  updatedAt: number;
  version: number;
}

export interface NorthCXAutomationDetail extends NorthCXAutomation {
  definition: NorthCXAutomationDefinition;
  /** Newest first. */
  versions: { status: NorthCXAutomationStatus; version: number }[];
}

export interface NorthCXAutomations {
  automations: NorthCXAutomation[];
  /** Off: nothing starts, whatever each automation says. */
  enabled: boolean;
  /** Runs that wait for a person. */
  waiting: NorthCXAutomationRun[];
}

/** What an automation can use on this server. */
export interface NorthCXAutomationCatalog {
  agents: string[];
  assistants: string[];
  destinations: string[];
  events: string[];
  reports: string[];
}

export type NorthCXAutomationAction =
  'approve' | 'pause' | 'propose' | 'reject' | 'resume' | 'retire';
