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

/** An agent that has versions, but none that is live. */
export interface AgentDraft {
  audience: 'customer' | 'staff';
  author: string;
  createdAt: number;
  id: string;
  /** Its newest version. */
  version: number;
}

export interface AgentDraftList {
  drafts: AgentDraft[];
}

export interface AgentList {
  agents: AgentSummary[];
}

export interface AgentScore {
  agent: string;
  average: number;
  scored: number;
}

export interface AgentSummary {
  /** A staff assistant works for the team and never answers customers. */
  audience: 'customer' | 'staff';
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
  /** It writes drafts: a person sends every reply and approves every action that changes something. */
  shadow: boolean;
  tools: AgentTool[];
  version: number | null;
}

/** A ready-made agent, to fill in and save as a first version. */
export interface AgentTemplate {
  audience: 'customer' | 'staff';
  category: string;
  channels: string[];
  description: string;
  does: string[];
  id: string;
  intent: string;
  needs: Record<string, unknown>;
  notes: string;
  parameters: TemplateParameter[];
  provenance: Record<string, unknown>;
  requiresTools: string[];
  /** How many tests come with it. */
  scenarios: number;
  sees: string[];
  title: string;
  version: string;
}

export interface AgentTool {
  /** The action has its own rule that can hold a use of it for a person. */
  approval: boolean;
  description: string;
  effect: 'read' | 'write';
  name: string;
}

export interface AlertDelivery {
  at?: number | null;
  attempts: number;
  /** What went wrong, without an address. */
  error?: string | null;
  status: 'failed' | 'not_configured' | 'retrying' | 'sent';
}

export interface AlertEmails {
  emails: string[];
}

export interface AlertEmailsBody {
  emails: string[];
}

export interface AlertEvent {
  at: number;
  /** The webhook in the settings file. */
  delivery?: AlertDelivery | null;
  detail: string;
  /** None when nobody was emailed about it. */
  email?: AlertDelivery | null;
  event: 'alert.cleared' | 'alert.fired' | 'alert.test';
  metric: string;
  rule: string;
  samples: number;
  severity: string;
  threshold: number | null;
  title: string;
  value: number | null;
  windowMinutes: number;
}

export interface AlertRuleBody {
  minSamples: number;
  on: boolean;
  threshold: number;
  windowMinutes: number;
}

export interface AlertRuleState {
  /** False for a rule in the settings file that fires below its threshold. */
  above: boolean;
  cooldownMinutes: number;
  metric: string;
  /** With fewer answers than this in the window, the rule stays quiet. */
  minSamples: number;
  name: string;
  on: boolean;
  severity: 'critical' | 'warning';
  /** A share from 0 to 1, or seconds for p95_latency_seconds. */
  threshold: number;
  title: string;
  windowMinutes: number;
}

export interface AlertStatus {
  active: FiringAlert[];
  /** Why no email can be sent now. */
  emailProblem: string | null;
  emails: string[];
  /** False when the settings file switches alerts off; the lists are then empty. */
  enabled: boolean;
  /** When this server process last looked. None in a process that runs no background jobs. */
  lastRun: number | null;
  recent: AlertEvent[];
  rules: AlertRuleState[];
  /** The rules come from NORTHCX_ALERT_RULES and cannot be changed here. */
  rulesFromFile: boolean;
  /** How many recent alerts could not be sent. */
  undelivered: number;
  webhook: boolean;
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

export interface ApproveBody {
  tools: Record<string, string>;
}

/** Whether every entry is as it was written. */
export interface AuditCheck {
  brokenAt?: number | null;
  /** Left out, like the rest, for an organization that shares this server: the log runs through every organization's entries. */
  checked?: number;
  head?: string | null;
  ok: boolean;
  reason?: string | null;
}

/** One thing someone did, or tried to. It never holds what a customer said. */
export interface AuditEntry {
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

export interface AuditNames {
  actions: string[];
  actors: string[];
}

export interface AuditPage {
  entries: AuditEntry[];
}

/** One version of an automation. */
export interface Automation {
  createdBy: string;
  decidedBy: string | null;
  /** Why this version was approved or not. */
  decisionNote: string | null;
  id: string;
  name: string;
  proposedBy: string | null;
  status: 'draft' | 'proposed' | 'published' | 'rejected' | 'retired' | 'superseded';
  steps: number;
  trigger: AutomationTrigger;
  updatedAt: number;
  version: number;
}

export interface AutomationApprover {
  group?: string;
  role?: string;
}

export interface AutomationBody {
  definition?: Record<string, unknown> | null;
  yaml?: string | null;
}

/** What an automation can use on this server. */
export interface AutomationCatalog {
  agents: string[];
  assistants: string[];
  destinations: string[];
  events: string[];
  kinds: string[];
  reports: string[];
  tools: Record<string, unknown>[];
  triggerInfo: Record<string, unknown>[];
  triggers: string[];
}

export interface AutomationDecisionBody {
  approve: boolean;
  note?: string | null;
}

export interface AutomationDetail {
  createdBy: string;
  decidedBy: string | null;
  /** Why this version was approved or not. */
  decisionNote: string | null;
  definition: Record<string, unknown>;
  id: string;
  lastRun: AutomationRun | null;
  name: string;
  nextRun: number | null;
  paused: boolean;
  proposedBy: string | null;
  status: 'draft' | 'proposed' | 'published' | 'rejected' | 'retired' | 'superseded';
  steps: number;
  trigger: AutomationTrigger;
  updatedAt: number;
  version: number;
  /** Newest first. */
  versions: AutomationVersion[];
  yaml: string;
}

export interface AutomationList {
  automations: AutomationSummary[];
  /** Off: nothing starts, whatever each automation says. */
  enabled: boolean;
}

export interface AutomationPaused {
  id: string;
  paused: boolean;
}

export interface AutomationRun {
  automationId: string;
  /** Who started it: a person's name, or what triggered it. */
  by: string;
  endedAt: number | null;
  error: string | null;
  id: string;
  outcome: string | null;
  startedAt: number;
  status: 'failed' | 'rejected' | 'running' | 'stopped' | 'succeeded' | 'timed_out' | 'waiting';
  steps: AutomationRunStep[];
  trigger: 'event' | 'manual' | 'schedule' | 'webhook';
  version: number;
  /** Set while the run waits for a person to answer. */
  waiting: AutomationWaiting | null;
}

export interface AutomationRunBody {
  input?: string;
}

export interface AutomationRunList {
  runs: AutomationRun[];
}

/** What one step did. Steps of some kinds record more than is listed here. */
export interface AutomationRunStep {
  ask?: string;
  decidedBy?: string;
  endedAt?: number;
  error?: string;
  id: string;
  kind: string;
  note?: string;
  output?: string;
  startedAt: number;
  status: string;
  /** What a branch did: `continue`, `stop` or `skip 2`. */
  took?: string;
}

export interface AutomationSaved {
  createdBy: string;
  decidedBy: string | null;
  /** Why this version was approved or not. */
  decisionNote: string | null;
  definition: Record<string, unknown>;
  id: string;
  name: string;
  proposedBy: string | null;
  status: 'draft' | 'proposed' | 'published' | 'rejected' | 'retired' | 'superseded';
  steps: number;
  trigger: AutomationTrigger;
  updatedAt: number;
  version: number;
  /** Shown once, for a new automation that another system starts. */
  webhookSecret?: string;
}

export interface AutomationSecret {
  /** Signs each call. Shown only here; the one before stops working at once. */
  webhookSecret: string;
}

export interface AutomationSettingsBody {
  enabled: boolean;
}

/** An automation, by its newest version. An earlier version may be the one that runs. */
export interface AutomationSummary {
  createdBy: string;
  decidedBy: string | null;
  /** Why this version was approved or not. */
  decisionNote: string | null;
  id: string;
  lastRun: AutomationRun | null;
  name: string;
  nextRun: number | null;
  paused: boolean;
  proposedBy: string | null;
  status: 'draft' | 'proposed' | 'published' | 'rejected' | 'retired' | 'superseded';
  steps: number;
  trigger: AutomationTrigger;
  updatedAt: number;
  version: number;
}

export interface AutomationTrigger {
  event?: string;
  everyHours?: number;
  type: 'event' | 'manual' | 'schedule' | 'webhook';
  /** A condition on what the trigger brings with it. */
  when?: string;
}

export interface AutomationVersion {
  createdBy: string;
  decidedBy: string | null;
  status: 'draft' | 'proposed' | 'published' | 'rejected' | 'retired' | 'superseded';
  version: number;
}

export interface AutomationWaiting {
  approver: AutomationApprover | null;
  ask: string;
  /** The start of the result the person is asked about. */
  preview: string;
  step: number;
  until: number;
}

/** How far the automatic score agrees with people's reviews. */
export interface Calibration {
  agreement: Rate;
  compared: number;
  disagreements: Disagreement[];
  /** The same for opinions asked of the AI model. */
  model: ModelCalibration;
  note: string;
  passMark: number;
  rubricVersion: number;
  scoreSaidBadReviewerSaidCorrect: number;
  scoreSaidGoodReviewerSaidWrong: number;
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
  /** The inputs that are a number, so that a company policy can limit them. */
  numericInputs: string[];
  source: string;
}

export interface Channel {
  address: string | null;
  agents: string[];
  configured: boolean;
  enabled: boolean;
  id: 'email' | 'sms' | 'telegram' | 'voice' | 'web' | 'whatsapp';
  inbound: string;
  label: string;
  lastReceivedAt: number | null;
  problem: string | null;
  /** Where it is set up: in the app, or in the server's settings file, which the app cannot change. */
  source: 'app' | 'settings';
}

export interface ChannelList {
  channels: Channel[];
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

export interface CoachingBody {
  about: string;
  note: string;
  sessionId: string;
}

export interface CoachingEntry {
  /** The person or agent the note is for. */
  about: string;
  author: string;
  createdAt: number;
  id: string;
  note: string;
  sessionId: string;
}

export interface CoachingList {
  notes: CoachingEntry[];
}

export interface ConnectionBody {
  name: string;
  secret?: string | null;
  token?: string | null;
  trusted?: boolean;
  url: string;
}

export interface ConnectionUpdateBody {
  clearSecret?: boolean;
  enabled?: boolean | null;
  secret?: string | null;
  token?: string | null;
  trusted?: boolean | null;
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

/** One reading of a website into a source. */
export interface Crawl {
  created: number;
  errors: string[];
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

export interface CrawlBody {
  delaySeconds?: number;
  excludePaths?: string[];
  includePaths?: string[];
  maxDepth?: number;
  maxPages?: number;
  prune?: boolean;
  url: string;
  useSitemap?: boolean;
}

export interface CrawlList {
  crawls: Crawl[];
  /** The operator has listed websites that may be read. */
  enabled: boolean;
}

export interface CrawlSchedule {
  createdAt: number;
  createdBy: string;
  enabled: boolean;
  everyHours: number;
  id: string;
  lastJobId: string | null;
  lastResult: string | null;
  lastRun: number | null;
  maxDepth: number;
  maxPages: number;
  nextRun: number;
  prune: boolean;
  sourceId: string;
  url: string;
}

export interface CrawlScheduleList {
  enabled: boolean;
  schedules: CrawlSchedule[];
}

export interface Customer {
  facts: CustomerFact[];
  /** Masked where it holds personal data, such as an email address. */
  id: string;
  idMasked: boolean;
  note: string;
  notes: CustomerNoteEntry[];
  /** A one-way code; the audit log uses it instead of the identifier. */
  ref: string;
  satisfaction: CustomerSatisfaction;
  /** Every conversation, including those older than the timeline goes back. */
  sessions: number;
  timeline: CustomerConversation[];
  /** The timeline leaves out older conversations within its window. */
  truncated: boolean;
  windowDays: number;
}

/** A conversation of one customer. Personal data in it is masked. */
export interface CustomerConversation {
  agentId: string;
  channel: string | null;
  endedAt: number;
  firstMessage: string;
  handedOff: boolean;
  handoffReasons: string[];
  lastStatus: string;
  rating: number | null;
  /** A colleague's verdict on the conversation, if there is one. */
  review: string | null;
  sessionId: string;
  startedAt: number;
  turns: number;
}

/** What was deleted with a customer. */
export interface CustomerErased {
  removed: Record<string, number>;
  sessions: number;
}

/** Everything held about one customer, unmasked. */
export interface CustomerExport {
  customerId: string;
  customerNotes: CustomerNoteEntry[];
  facts: Record<string, string>;
  generatedAt: number;
  memories: Record<string, unknown>[];
  sessions: Record<string, unknown>[];
}

/** Something agents remember about a customer and may use. */
export interface CustomerFact {
  addedBy: string;
  createdAt: number;
  id: string;
  sourceSession: string | null;
  text: string;
  updatedAt: number;
}

export interface CustomerFindBody {
  orderNumber: string;
}

export interface CustomerIdentifier {
  id: string;
  ref: string;
}

export interface CustomerLookupBody {
  customerId?: string | null;
  sessionId?: string | null;
}

export interface CustomerNoteBody {
  customerId?: string | null;
  note: string;
  sessionId?: string | null;
}

export interface CustomerNoteEntry {
  author: string;
  createdAt: number;
  id: string;
  note: string;
}

export interface CustomerRemoveBody {
  customerId?: string | null;
  reason: string;
  sessionId?: string | null;
}

export interface CustomerRevealBody {
  customerId?: string | null;
  reason: string;
  sessionId?: string | null;
}

export interface CustomerSatisfaction {
  average: number | null;
  counts: string;
  handedOff: number;
  rated: number;
}

export interface CustomerSettingsBody {
  enabled: boolean;
}

export interface DailyLimits {
  dailyMoneyLimit: number | null;
  dailyTokenLimit: number | null;
  /** False when they come from the server's settings file, or when there are none. */
  setInApp: boolean;
}

export interface DayFigures {
  conversations: number;
  errors: number;
  escalated: number;
  guardrailBlocks: number;
  p95Latency: number | null;
  /** The start of the hour or day in UTC, in seconds since 1970. */
  start: number;
  tokens: number;
  turns: number;
}

export interface DecisionBody {
  approved: boolean;
  by?: string | null;
  note?: string | null;
}

export interface Deleted {
  deleted: boolean;
}

export interface Disagreement {
  score: number;
  sessionId: string;
  verdict: string;
}

export interface DocumentBody {
  sourceUpdatedAt?: number | null;
  text: string;
  title: string;
  url?: string | null;
}

/** A reply an agent wrote, and what a person did with it. */
export interface Draft {
  agentId: string;
  agentVersion: number | null;
  createdAt: number;
  customerId: string | null;
  customerMessage: string;
  decidedAt: number | null;
  decidedBy: string | null;
  draft: string;
  /** What the customer got. Null when nothing was sent. */
  finalText: string | null;
  id: string;
  note: string | null;
  reasons: string[];
  sessionId: string;
  state: 'edited' | 'expired' | 'pending' | 'rejected' | 'sent';
  traceId: string;
}

export interface DraftList {
  drafts: Draft[];
}

export interface DraftSummary {
  /** Drafts sent unchanged, out of those decided. */
  agreement: Rate;
  days: number;
  decided: number;
  edited: number;
  expired: number;
  note: string;
  pending: number;
  rejected: number;
  rejectReasons: Record<string, number>;
  sent: number;
  total: number;
}

export interface EmailChannelBody {
  address: string;
  agent: string;
  fromName?: string;
  imapHost: string;
  imapPort?: number;
  /** Leave out to keep the stored one. */
  password?: string | null;
  smtpHost: string;
  smtpPort?: number;
  username: string;
}

export interface EmailChannelSettings {
  /** False until the server has a master key: passwords cannot be stored without one. */
  canStore: boolean;
  /** When the mailbox was last looked at. */
  checkedAt: number | null;
  problem: string | null;
  settings: EmailSettings | null;
  /** Messages that were not answered: too large, unreadable, or tried for a day. */
  skipped: number;
  /** Messages that could not be answered yet and are tried again. */
  waiting: number;
}

export interface EmailSettings {
  address: string;
  agent: string;
  enabled: boolean;
  fromName: string;
  imapHost: string;
  imapPort: number;
  savedAt: number;
  savedBy: string;
  smtpHost: string;
  smtpPort: number;
  username: string;
}

export interface EmailTestBody {
  to: string;
}

export interface EmailTestSent {
  sent: boolean;
}

export interface Enabled {
  enabled: boolean;
}

export interface EnabledBody {
  enabled: boolean;
}

export interface EstimatedCost {
  amount: number;
  basis: string;
  perConversation: number | null;
}

export interface FactRemoved {
  removed: boolean;
}

export interface FigureSeries {
  bucket: string;
  points: DayFigures[];
}

export interface FiringAlert {
  advice: string;
  detail: string;
  last_fired: number;
  rule: string;
  samples: number;
  severity: 'critical' | 'warning';
  since: number;
  title: string;
  value: number;
}

export interface Gate {
  agent: string;
  agentDigest: string | null;
  covered: number;
  /** Scenarios about an action this version does not have. They are not needed for its release. */
  notApplicable: string[];
  reasons: string[];
  required: number;
  runIds: string[];
  satisfied: boolean;
}

export interface GateList {
  gates: Gate[];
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

export interface HubBody {
  agentId: string;
  by?: string | null;
  /** Refuse if there is already an agent with this id, instead of adding a version to it. */
  mustBeNew?: boolean;
  note?: string | null;
  params?: Record<string, unknown>;
}

export interface JudgeBody {
  sessionId: string;
}

export interface KeyBody {
  agents?: string[] | null;
  environments?: string[] | null;
  expiresInDays?: number | null;
  name: string;
  role: string;
}

export interface KnowledgeDocument {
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

export interface KnowledgeDocumentList {
  documents: KnowledgeDocument[];
}

export interface KnowledgeDocumentSaved {
  document: KnowledgeDocument;
  status: 'created' | 'unchanged' | 'updated';
}

export interface KnowledgeDocumentText {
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
  text: string;
  /** The text was put together from its passages, so its layout may differ from the original. */
  textRebuilt: boolean;
  title: string;
  url: string | null;
}

export interface KnowledgeFileImported {
  document: KnowledgeDocument;
  kind: string;
  status: 'created' | 'unchanged' | 'updated';
}

/** What customers asked for in vain. Personal data in it is masked. */
export interface KnowledgeGaps {
  messagesBeforeHandoff: MessageBeforeHandoff[];
  unansweredSearches: UnansweredSearch[];
}

export interface KnowledgePassage {
  documentId: string;
  score: number;
  section: string;
  sourceId: string;
  stale: boolean;
  text: string;
  title: string;
  updatedAt: number;
  url: string | null;
  via: 'both' | 'keyword' | 'meaning';
}

export interface KnowledgePassageList {
  passages: KnowledgePassage[];
}

export interface KnowledgeSource {
  /** Left out of the answer to creating one. */
  createdAt?: number;
  id: string;
  name: string;
  /** Documents nobody reviewed for this long are out of date. `null`: they never are. */
  staleAfterDays: number | null;
}

export interface KnowledgeSourceDeleted {
  deleted: boolean;
  documents: number;
}

export interface KnowledgeSourceList {
  sources: KnowledgeSource[];
}

/** Seconds. */
export interface Latency {
  p50: number | null;
  /** The slowest 1 in 20 took this long or longer. */
  p95: number | null;
  samples: number;
}

export interface LimitsCleared {
  cleared: boolean;
}

export interface LimitsSaved {
  saved: boolean;
  setHere: Record<string, number | number | string>;
}

export interface LiveAgent {
  agentId: string;
  /** The server has its own file for this agent, which is used when no version is live. */
  baseline: boolean;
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

export interface MessageBeforeHandoff {
  count: number;
  message: string;
}

export interface ModelCalibration {
  agreement: Rate;
  compared: number;
  disagreements: Disagreement[];
  judged: number;
  note: string;
}

/** What the AI model thinks of a conversation. */
export interface ModelOpinion {
  by: string;
  createdAt: number;
  judgedBy: string;
  reason: string;
  rubricVersion: number;
  sessionId: string;
  verdict: 'good' | 'poor';
}

export interface ModelPrice {
  /** Whether its price is in the currency of the limits. Without that its use counts as zero. */
  counts: boolean;
  /** Whether this server is set up to call it. False for one that was only used in the last 30 days. */
  inUse: boolean;
  /** As provider:model. */
  model: string;
  price: PricePerMillion | null;
  /** Entered in the app, or in the server's providers file. */
  source: 'app' | 'file' | null;
}

export interface ModelPriceBody {
  inputPerMillion: number;
  model: string;
  outputPerMillion: number;
}

export interface ModelPriceList {
  currency: string;
  models: ModelPrice[];
}

export interface NewAccessKey {
  active: boolean;
  /** The only agents it is for, if it is limited to some. */
  agents: string[] | null;
  createdAt: number;
  createdBy: string;
  environments: string[] | null;
  expiresAt: number | null;
  id: string;
  /** The key to hand over. It cannot be shown a second time. */
  key: string;
  lastUsedAt: number | null;
  name: string;
  prefix: string;
  revokedAt: number | null;
  revokedBy: string | null;
  role: string;
}

export interface OfferedAction {
  access: 'changes' | 'reads';
  approved: boolean;
  /** It was allowed, and the system has changed it since. */
  changed: boolean;
  description: string;
  /** Send it back when allowing the action, so that exactly what was seen is allowed. */
  fingerprint: string;
  inputs: string[];
  name: string;
  serverName: string;
}

/** A conversation that mentions an order number. */
export interface OrderMatch {
  agentId: string;
  /** `null` when nobody knows who the customer was. */
  customerRef: string | null;
  firstMessage: string;
  sessionId: string;
  startedAt: number;
}

export interface OrderMatches {
  matches: OrderMatch[];
  note: string;
  /** There were more conversations than could be looked through. */
  truncated: boolean;
  windowDays: number;
}

export interface OrgPolicyBody {
  appliesTo?: string[] | null;
  cases?: Record<string, unknown>[];
  config?: Record<string, unknown>;
  name: string;
  policy: string;
}

export interface OrgPolicyDecisionBody {
  note?: string | null;
}

export interface OrgPolicyEditBody {
  appliesTo?: string[] | null;
  cases?: Record<string, unknown>[] | null;
  config?: Record<string, unknown> | null;
}

export interface OrgPolicyProveBody {
  cases?: Record<string, unknown>[];
  config?: Record<string, unknown>;
  policy: string;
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

export interface People {
  people: PersonOut[];
  signIn: boolean;
}

export interface Period {
  from: number;
  to: number;
}

export interface PersonOut {
  askedAt: number;
  email: string;
  emailConfirmed: boolean;
  id: string;
  lastUsedAt: number | null;
  name: string;
  removedAt: number | null;
  removedBy: string | null;
  role: string | null;
  roleAt: number | null;
  roleBy: string | null;
  state: 'active' | 'removed' | 'waiting';
}

export interface PersonRoleBody {
  name?: string | null;
  role: string;
}

export interface PhoneChannelSettings {
  /** False until the server has a master key: secrets cannot be stored without one. */
  canStore: boolean;
  /** Why the last reply could not be sent. */
  problem: string | null;
  settings: PhoneSettings | null;
}

export interface PhoneSettings {
  /** The Twilio Account SID, or the ID Meta gives the WhatsApp number. */
  account: string;
  agent: string;
  enabled: boolean;
  number: string;
  publicAddress: string;
  savedAt: number;
  savedBy: string;
  /** WhatsApp only: the admin enters it at Meta together with the address. */
  verifyToken: string | null;
  /** Where the service has to send messages: the admin enters it there. */
  webhook: string;
}

/** One version of a policy. */
export interface Policy {
  /** Null for every customer agent. */
  appliesTo: string[] | null;
  cases: PolicyCase[];
  config: Record<string, unknown>;
  createdAt: number;
  createdBy: string;
  decidedBy: string | null;
  decisionNote: string | null;
  id: string;
  /** It is in force. */
  locked: boolean;
  name: string;
  /** The kind of rule. */
  policy: string;
  proof: PolicyProof;
  proposedBy: string | null;
  status: 'active' | 'draft' | 'proposed' | 'rejected' | 'retired' | 'superseded';
  updatedAt: number;
  version: number;
}

/** One example that shows what the policy lets through or stops. */
export interface PolicyCase {
  expected: 'allowed' | 'blocked';
  /** The words of a reply, or for an action `{tool, input}`. */
  input: unknown;
  on: 'reply' | 'tool';
}

export interface PolicyCaseResult {
  expected: string | null;
  /** Null when the example could not be read. */
  got: 'allowed' | 'blocked' | null;
  input: unknown;
  ok: boolean;
  on: string | null;
  reason: string | null;
}

export interface PolicyList {
  policies: PolicyWithVersions[];
}

export interface PolicyProof {
  passed: boolean;
  problems: string[];
  ranAt: number;
  results: PolicyCaseResult[];
}

export interface PolicyVersion {
  createdBy: string;
  decidedBy: string | null;
  status: 'active' | 'draft' | 'proposed' | 'rejected' | 'retired' | 'superseded';
  version: number;
}

/** The newest version, with the one that is in force. */
export interface PolicyWithVersions {
  /** Null for every customer agent. */
  appliesTo: string[] | null;
  cases: PolicyCase[];
  config: Record<string, unknown>;
  createdAt: number;
  createdBy: string;
  decidedBy: string | null;
  decisionNote: string | null;
  id: string;
  inForce: Policy | null;
  /** It is in force. */
  locked: boolean;
  name: string;
  /** The kind of rule. */
  policy: string;
  proof: PolicyProof;
  proposedBy: string | null;
  status: 'active' | 'draft' | 'proposed' | 'rejected' | 'retired' | 'superseded';
  updatedAt: number;
  version: number;
  versions: PolicyVersion[];
}

export interface PricePerMillion {
  currency: string;
  inputPerMillion: number;
  outputPerMillion: number;
}

export interface PrivacyRequestBody {
  customerId?: string | null;
  reason: string;
  sessionId?: string | null;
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

export interface RefundLimitBody {
  /** In the shop's currency, per order. Null: every refund waits for a person. */
  amount: number | null;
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

export interface ReviewBody {
  failures?: string[];
  handoff?: string;
  note?: string;
  verdict: string;
}

/** A conversation worth a person's look, and why. */
export interface ReviewItem {
  agentId: string;
  endedAt: number;
  firstMessage: string;
  handedOff: boolean;
  lastStatus: string;
  rating: number | null;
  reasons: string[];
  review: ConversationReview | null;
  sessionId: string;
  startedAt: number;
  turns: number;
  weight: number;
}

export interface ReviewQuality {
  correctRate: Rate;
  escalationCorrectness: Rate;
  failuresByKind: Record<string, number>;
  note: string;
  period: Period;
  reviewed: number;
  unneededEscalationRate: Rate;
}

export interface ReviewQueue {
  queue: ReviewItem[];
}

export interface RollbackBody {
  by?: string | null;
  environment?: string;
  note?: string | null;
  toVersion?: number | null;
}

export interface Rubric {
  checks?: RubricChecks;
  criteria: RubricRule[];
  isDefault: boolean;
  passMark: number;
  /** Share of other conversations also sent for review, 0 to 1. */
  sample: number;
  version: number;
}

export interface RubricBody {
  criteria: Record<string, unknown>[];
  passMark?: number;
  sample?: number;
}

export interface RubricChecks {
  kinds: string[];
}

export interface RubricReset {
  reset: boolean;
}

/** One rule of the scorecard, checked against what was recorded. */
export interface RubricRule {
  check: string;
  id: string;
  label: string;
  /** The rating or number of messages, for the checks that need one. */
  n?: number;
  phrases?: string[];
  weight: number;
}

export interface RuleScore {
  failed: number;
  id: string;
  label: string;
  passed: number;
}

export interface Satisfaction {
  average: number | null;
  distribution: Record<string, number>;
  responseRate: Rate;
  responses: number;
}

export interface Saved {
  replaced: boolean;
  saved: boolean;
}

export interface ScenarioBody {
  scenario?: Record<string, unknown> | null;
  yaml?: string | null;
}

export interface ScenarioDeleted {
  deleted: boolean;
}

export interface ScenarioDetail {
  definition: Record<string, unknown>;
  digest: string;
  editable: boolean;
  name: string;
  required: boolean;
  revision: number | null;
  source: 'file' | 'managed';
  updatedAt: number | null;
  updatedBy: string | null;
  yaml: string;
}

export interface ScenarioDraft {
  scenario: Record<string, unknown>;
  warnings: string[];
  yaml: string;
}

export interface ScenarioList {
  managedAvailable: boolean;
  modes: ('demo' | 'live' | 'scripted')[];
  scenarios: ScenarioSummary[];
}

export interface ScenarioSaved {
  digest: string;
  name: string;
  required: boolean;
  revision: number;
}

export interface ScenarioSummary {
  agent: string;
  description: string;
  digest: string;
  editable: boolean;
  judge: boolean;
  name: string;
  required: boolean;
  source: 'file' | 'managed';
  steps: number;
  tags: string[];
}

export interface ScheduleBody {
  delaySeconds?: number;
  everyHours: number;
  excludePaths?: string[];
  includePaths?: string[];
  maxDepth?: number;
  maxPages?: number;
  prune?: boolean;
  url: string;
  useSitemap?: boolean;
}

export interface Scorecards {
  averageScore: number | null;
  byAgent: AgentScore[];
  byCheck: RuleScore[];
  conversations: number;
  days: number;
  lowest: ScoredConversation[];
  note: string;
  passMark: number;
  passRate: Rate;
  rubricVersion: number;
  sampleToReview: string[];
  scored: number;
  /** There were more conversations than are scored at once. */
  truncated: boolean;
}

export interface ScoredConversation {
  agentId: string;
  criteria: ScoredRule[];
  score: number;
  sessionId: string;
  startedAt: number;
  turns: number;
}

export interface ScoredRule {
  id: string;
  label: string;
  reason: string | null;
  result: 'fail' | 'na' | 'pass';
  weight: number;
}

/** Whether search also matches by meaning, or by words alone. Only `enabled` is sent when it does not. */
export interface SearchIndex {
  enabled: boolean;
  indexed?: number;
  lastError?: string | null;
  lastRun?: number | null;
  model?: string;
  models?: Record<string, unknown>[];
  passages?: number;
  /** Passages still being prepared. */
  pending?: number;
}

export interface SettleBody {
  by?: string | null;
  happened: boolean;
  note: string;
}

export interface ShadowDecisionBody {
  action: 'edit' | 'reject' | 'send';
  by?: string | null;
  note?: string | null;
  reasons?: string[];
  text?: string | null;
}

export interface ShopAction {
  /** The live agents that have it. */
  agents: string[];
  description: string;
  effect: 'read' | 'write';
  name: string;
}

export interface ShopBody {
  address: string;
  /** The consumer key. Leave both parts out to keep the stored ones. */
  key?: string | null;
  /** The consumer secret. */
  secret?: string | null;
}

export interface ShopConnection {
  actions: ShopAction[];
  /** False until the server has a master key: keys cannot be stored without one. */
  canStore: boolean;
  /** Why the shop could not be used the last time an agent tried. */
  problem: string | null;
  settings: ShopSettings | null;
}

export interface ShopSettings {
  address: string;
  /** False when the key may only read: orders can be looked up, refunds cannot be made. */
  canRefund: boolean;
  currency: string;
  enabled: boolean;
  kind: string;
  /** Up to how much per order an agent refunds without a person, in the shop's currency. None: every refund waits for a person. */
  refundLimit: string | null;
  savedAt: number;
  savedBy: string;
}

export interface SignIn {
  name: string;
  needsFirstAdmin: boolean;
  permissions: string[];
  state: 'active' | 'removed' | 'waiting';
}

export interface SignInBody {
  email: string;
  emailConfirmed: boolean;
  name: string;
}

export interface SimRunBody {
  agent?: string | null;
  mode?: string;
  model?: string | null;
  only?: string | null;
  skipJudge?: boolean;
  version?: number | null;
}

export interface SimulationCounts {
  failed: number;
  passed: number;
  required_failed: number;
  total: number;
}

export interface SimulationFailure {
  actual: unknown;
  check: string;
  expected: unknown;
  where: string;
}

export interface SimulationResult {
  agent: string;
  agent_digest: string | null;
  name: string;
  notes: string[];
  pass_rate: number;
  passed: boolean;
  required: boolean;
  scenario_digest: string;
  source: string;
  /** More than one when a real model runs a scenario that asks to be repeated. */
  trials: SimulationTrial[];
}

export interface SimulationRun {
  agentDigests: Record<string, string>;
  counts: SimulationCounts;
  createdAt: number;
  id: string;
  meta: Record<string, unknown>;
  mode: 'demo' | 'live' | 'scripted';
  passed: boolean;
  seconds: number;
  source: string;
}

export interface SimulationRunDetail {
  agentDigests: Record<string, string>;
  counts: SimulationCounts;
  createdAt: number;
  id: string;
  meta: Record<string, unknown>;
  mode: 'demo' | 'live' | 'scripted';
  /** Scenarios left out because they are about an action the tested version does not have. */
  notApplicable: string[];
  /** Scenarios left out because they need the scripted model. */
  notRun: string[];
  passed: boolean;
  results: SimulationResult[];
  seconds: number;
  source: string;
}

export interface SimulationRunList {
  runs: SimulationRun[];
}

export interface SimulationTrial {
  failures: SimulationFailure[];
  judge: Record<string, unknown> | null;
  model_calls: number;
  passed: boolean;
  seconds: number;
  trace_ids: string[];
}

export interface SkippedAction {
  name: string;
  reason: string;
}

export interface SmsChannelBody {
  /** The Twilio Account SID. */
  account: string;
  agent: string;
  number: string;
  publicAddress: string;
  /** The auth token. Leave out to keep the stored one. */
  token?: string | null;
}

export interface SourceBody {
  id: string;
  name: string;
  staleAfterDays?: number | null;
}

/** Both are required: leaving out the limit must not quietly remove it. null means no limit. */
export interface SourceSettingsBody {
  name: string;
  staleAfterDays: number | null;
}

export interface SystemConnection {
  /** The allowed actions. */
  actions: ShopAction[];
  approvedTools: string[];
  createdAt: number;
  createdBy: string;
  enabled: boolean;
  host: string;
  id: string;
  name: string;
  /** Why the system or one of its actions could not be used the last time an agent tried. */
  problem: string | null;
  /** The name of the credential, never its value. */
  secret: string | null;
  /** When the access token was entered in the app, and by whom. None when there is none, or it comes from the settings file. */
  token: SystemToken | null;
  /** Whether the system is believed when it says that an action only looks things up. If not, every action waits for a person. */
  trusted: boolean;
  updatedAt: number;
  updatedBy: string;
  url: string;
}

export interface SystemConnectionList {
  /** Hosts the settings file names. */
  allowedHosts: string[];
  /** False until the server has a master key: access tokens cannot be stored without one. */
  canStore: boolean;
  connections: SystemConnection[];
}

export interface SystemReview {
  /** Actions that cannot be allowed, and why. */
  skipped: SkippedAction[];
  tools: OfferedAction[];
}

export interface SystemToken {
  savedAt: number;
  savedBy: string;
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

export interface TemplateInstalled {
  agent: string;
  install: Record<string, unknown>;
  live: boolean;
  requirements: Record<string, unknown>;
  scenariosSaved: string[];
  tests: TemplateTests;
  version: number;
}

export interface TemplateList {
  templates: AgentTemplate[];
}

export interface TemplateParameter {
  default: string | null;
  description: string;
  name: string;
  required: boolean;
}

export interface TemplateTests {
  counts?: Record<string, number> | null;
  passed?: boolean | null;
  ran: boolean;
  /** Why they did not run. */
  reason?: string | null;
  runId?: string | null;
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

export interface UnansweredSearch {
  count: number;
  query: string;
}

export interface Usage {
  byAgent: UsedByAgent[];
  byModel: UsedFor[];
  /** Staff use, by team. */
  byTeam: UsedFor[];
  /** Everything that was not an agent's conversation, such as drafting, reply suggestions and live simulations. */
  byUse: UsedFor[];
  currency: string;
  days: number;
  limits: DailyLimits;
  rows: UsedOnDay[];
  /** Since midnight UTC, which is what the daily limits count. */
  today: Used;
  totals: Used;
}

export interface Used {
  /** In `currency`. A model without a price in it counts as zero. */
  cost: number;
  tokens: number;
}

export interface UsedByAgent {
  agent: string;
  /** In `currency`. A model without a price in it counts as zero. */
  cost: number;
  tokens: number;
}

export interface UsedFor {
  /** In `currency`. A model without a price in it counts as zero. */
  cost: number;
  name: string;
  tokens: number;
}

export interface UsedOnDay {
  /** None when the model was used for something other than an agent's conversation; `use` then says what. */
  agent: string | null;
  /** In `currency`. A model without a price in it counts as zero. */
  cost: number;
  /** A UTC day, as YYYY-MM-DD. */
  day: string;
  tokens: number;
  use: string | null;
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

export interface WhatsAppChannelBody {
  /** The phone number ID Meta gives the number. */
  account: string;
  agent: string;
  /** Leave out to keep the stored one. */
  appSecret?: string | null;
  publicAddress: string;
  /** The access token. Leave out to keep the stored one. */
  token?: string | null;
}
