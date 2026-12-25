import type * as AgentServer from './agentServer';

export type NorthCXApproval = Omit<AgentServer.Approval, 'customer_id' | 'input'> & {
  /** A one-way short name. The customer's own identifier stays on the server. */
  customerRef: string | null;
  input: Record<string, unknown>;
};

export type NorthCXDecision = NorthCXApproval & Pick<AgentServer.ApprovalDecision, 'resume'>;

export type NorthCXHandoff = Omit<AgentServer.Handoff, 'customerId'> & {
  /** A one-way short name. The customer's own identifier stays on the server. */
  customerRef: string | null;
};

/** A reply an agent wrote for a person to send. */
export type NorthCXDraft = Omit<AgentServer.Draft, 'customerId'> & {
  /** A one-way short name. The customer's own identifier stays on the server. */
  customerRef: string | null;
};

export interface NorthCXDraftDecision {
  action: AgentServer.ShadowDecisionBody['action'];
  note?: string;
  reasons?: string[];
  /** The person's own words, when they changed the draft. */
  text?: string;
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

export type NorthCXConversationSummary = AgentServer.ConversationSummary;

export type NorthCXConversation = AgentServer.Transcript;

export type NorthCXAlerts = AgentServer.AlertStatus;

export type NorthCXAlertEvent = AgentServer.AlertEvent;

export type NorthCXAlertRule = AgentServer.AlertRuleState;

export type NorthCXAlertRuleInput = AgentServer.AlertRuleBody & { name: string };

export type NorthCXModelPrice = AgentServer.ModelPrice;

/** What the AI models used and cost, the daily limits, and what each model costs. */
export type NorthCXCosts = AgentServer.Usage & { prices: AgentServer.ModelPriceList };

export type NorthCXPriceInput = AgentServer.ModelPriceBody;

export interface NorthCXLimitsInput {
  currency: string;
  /** Null for no limit. */
  dailyMoneyLimit: number | null;
  dailyTokenLimit: number | null;
}

export type NorthCXAgent = AgentServer.AgentSummary;

export type NorthCXAgentDraft = AgentServer.AgentDraft;

export type NorthCXAgentTemplate = Pick<
  AgentServer.AgentTemplate,
  'audience' | 'description' | 'id' | 'parameters' | 'requiresTools' | 'title'
>;

export interface NorthCXNewAgent {
  /** The new agent's own id. */
  id: string;
  note: string;
  params: Record<string, string>;
  template: string;
}

export type NorthCXKnowledgeSource = AgentServer.KnowledgeSource;

export type NorthCXKnowledgeDocument = AgentServer.KnowledgeDocument;

export type NorthCXSaveStatus = AgentServer.KnowledgeDocumentSaved['status'];

export type NorthCXPassage = AgentServer.KnowledgePassage;

export type NorthCXCrawl = AgentServer.Crawl;

export type NorthCXCrawlSchedule = AgentServer.CrawlSchedule;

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

export type NorthCXRate = AgentServer.Rate;

export type NorthCXOverview = AgentServer.Overview;

export type NorthCXDay = AgentServer.DayFigures;

export interface NorthCXAnalytics {
  days: NorthCXDay[];
  gaps: AgentServer.KnowledgeGaps;
  /** The period of the same length just before. */
  previous: NorthCXOverview;
  summary: NorthCXOverview;
}

export type NorthCXPerson = AgentServer.PersonOut & {
  /** The person who asks. */
  mine: boolean;
};

export interface NorthCXPeople {
  people: NorthCXPerson[];
  /** People sign in to this app. Otherwise everybody needs an access key. */
  signIn: boolean;
}

export type NorthCXAccessKey = Omit<AgentServer.AccessKey, 'prefix'> & {
  /** The key of the person who asks. */
  mine: boolean;
};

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

export type NorthCXChannel = AgentServer.Channel;

export type NorthCXSystem = AgentServer.SystemConnection;

export type NorthCXSystemList = AgentServer.SystemConnectionList;

export type NorthCXSystemReview = AgentServer.SystemReview;

export interface NorthCXSystemInput {
  name: string;
  token?: string;
  url: string;
}

export interface NorthCXSystemChange {
  enabled?: boolean;
  id: string;
  token?: string;
  trusted?: boolean;
}

export type NorthCXShop = AgentServer.ShopConnection;

export type NorthCXShopSettings = AgentServer.ShopSettings;

export interface NorthCXShopInput {
  address: string;
  /** Both parts left out, NorthCX keeps the ones it has. */
  key?: string;
  secret?: string;
}

export type NorthCXEmailChannel = AgentServer.EmailChannelSettings;

export type NorthCXEmailSettings = AgentServer.EmailSettings;

export type NorthCXEmailInput = Required<Omit<AgentServer.EmailChannelBody, 'password'>> & {
  /** Left out, NorthCX keeps the one it has. */
  password?: string;
};

/** SMS and WhatsApp are set up alike. */
export type NorthCXPhoneId = 'sms' | 'whatsapp';

export type NorthCXPhoneChannel = AgentServer.PhoneChannelSettings;

export type NorthCXPhoneSettings = AgentServer.PhoneSettings;

interface PhoneInput {
  /** The Twilio Account SID, or the ID Meta gives the number. */
  account: string;
  agent: string;
  publicAddress: string;
  /** Left out, NorthCX keeps the one it has. */
  token?: string;
}

export type NorthCXPhoneInput =
  | (PhoneInput & { appSecret?: string; id: 'whatsapp' })
  | (PhoneInput & { id: 'sms'; number: string });

export type NorthCXAuditEntry = AgentServer.AuditEntry;

export interface NorthCXAuditFilter {
  action?: string;
  actor?: string;
}

export interface NorthCXAuditPage {
  entries: NorthCXAuditEntry[];
  /** There are older ones. */
  more: boolean;
}

export type NorthCXAuditCheck = AgentServer.AuditCheck;

export interface NorthCXStatus {
  /** The operator has set NORTHCX_API_URL. */
  configured: boolean;
  /** This person has a role, or has saved an access key that NorthCX accepts. */
  connected: boolean;
  /** Set while the assistant has not read this connection's tools yet. */
  connectorId?: string;
  /** The address an admin finds them by. Only while they have no role. */
  email?: string;
  name?: string;
  /** Nobody can give them a role yet. */
  needsFirstAdmin?: boolean;
  permissions: string[];
  /** Whether their sign-in has a role. Missing when they use an access key. */
  signIn?: AgentServer.PersonOut['state'];
}

/** Names a customer by the company's own identifier, or as the customer of a conversation. */
export type NorthCXCustomerTarget = { customerId: string } | { sessionId: string };

export type NorthCXErasure = AgentServer.CustomerErased;

export type NorthCXCustomerConversation = AgentServer.CustomerConversation;

export type NorthCXCustomer = AgentServer.Customer;

export type NorthCXOrderMatches = AgentServer.OrderMatches;

export type NorthCXReviewInput = Omit<AgentServer.ConversationReview, 'reviewedAt' | 'reviewer'>;

export type NorthCXReview = AgentServer.ConversationReview;

export type NorthCXReviewItem = AgentServer.ReviewItem;

export interface NorthCXQualityResults {
  calibration: AgentServer.Calibration;
  reviews: AgentServer.ReviewQuality;
  scores: AgentServer.Scorecards;
}

export type NorthCXRule = AgentServer.RubricRule;

export type NorthCXScorecardInput = Pick<NorthCXScorecard, 'criteria' | 'passMark' | 'sample'>;

export type NorthCXScorecard = AgentServer.Rubric;

export type NorthCXOpinion = AgentServer.ModelOpinion;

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
  /** It shows what NorthCX does when the AI misbehaves, so only the recorded replies can run it. */
  scripted_only?: boolean;
  turns: NorthCXTestStep[];
}

export type NorthCXTest = Omit<AgentServer.ScenarioDetail, 'definition'> & {
  definition: NorthCXTestDefinition;
};

export type NorthCXTestMode = AgentServer.SimulationRun['mode'];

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

export type NorthCXReleaseCheck = Pick<
  AgentServer.Gate,
  'agent' | 'covered' | 'reasons' | 'required' | 'satisfied'
>;

export interface NorthCXTests {
  canSave: boolean;
  checks: NorthCXReleaseCheck[];
  modes: NorthCXTestMode[];
  tests: NorthCXTestSummary[];
}

export type NorthCXTestFailure = AgentServer.SimulationFailure;

export type NorthCXTestResult = AgentServer.SimulationResult;

export type NorthCXTestRunSummary = AgentServer.SimulationRun;

export type NorthCXTestRun = AgentServer.SimulationRunDetail;

/** A test made from a real conversation, for a person to check before saving. */
export type NorthCXTestDraft = Omit<AgentServer.ScenarioDraft, 'scenario'> & {
  scenario: NorthCXTestDefinition;
};

/** An agent's definition. NorthCX defines the format; the app only changes the parts it has a control for. */
export interface NorthCXAgentSpec {
  [key: string]: unknown;
  /** Actions whose every use waits for a person, on top of any rule the action has. */
  approvals?: { always?: string[] };
  audience?: 'customer' | 'staff';
  forced_handoff?: { name: string }[];
  id: string;
  instructions: string;
  /** It writes drafts, and a person sends every reply. */
  shadow?: boolean;
  tools: string[];
}

export type NorthCXAgentVersion = AgentServer.Version;

export type NorthCXAgentVersionDetail = Omit<AgentServer.VersionDetail, 'spec'> & {
  spec: NorthCXAgentSpec;
};

export type NorthCXLiveAgent = Omit<AgentServer.LiveAgent, 'spec'> & { spec: NorthCXAgentSpec };

export type NorthCXAction = Pick<
  AgentServer.CatalogTool,
  'approval' | 'audience' | 'description' | 'effect' | 'name'
>;

export type NorthCXChecklist = Pick<AgentServer.Checklist, 'checks' | 'ready'>;

/** What comes of asking for a release. */
export interface NorthCXReleaseOutcome {
  /** Nothing is released yet: a second person has to approve it first. */
  waiting: boolean;
}

/** A release that one person asked for and a second person decides on. */
export type NorthCXReleaseRequest = Pick<
  AgentServer.ReleaseRequest,
  'agent' | 'createdAt' | 'decisionNote' | 'environment' | 'id' | 'status'
> & {
  /** This person asked for it, so somebody else has to approve it. */
  mine: boolean;
  /** Null when this person may not see whose key asked. */
  requestedBy: string | null;
  version: number;
};

export interface NorthCXReleaseRequests {
  requests: NorthCXReleaseRequest[];
  /** Environments where NorthCX wants a second person to approve a release. */
  secondPerson: string[];
}

export type NorthCXReleaseDecision = 'approve' | 'cancel' | 'reject';

export type NorthCXTryTurn = AgentServer.TryTurn;

export type NorthCXTryAnswer = Pick<AgentServer.TryAnswer, 'reply' | 'status' | 'toolsCalled'>;

/** One step of an automation. What else it holds depends on its kind. */
export interface NorthCXAutomationStep {
  [setting: string]: unknown;
  id: string;
  kind: string;
}

export type NorthCXAutomationTrigger = AgentServer.AutomationTrigger;

export type NorthCXAutomationDefinition = {
  description?: string;
  id: string;
  limits?: { maxSeconds: number };
  name: string;
  steps: NorthCXAutomationStep[];
  trigger: NorthCXAutomationTrigger;
};

export type NorthCXAutomationRun = AgentServer.AutomationRun;

export type NorthCXAutomation = AgentServer.AutomationSummary;

export type NorthCXAutomationDetail = Omit<AgentServer.AutomationDetail, 'definition'> & {
  definition: NorthCXAutomationDefinition;
};

export interface NorthCXAutomations {
  automations: NorthCXAutomation[];
  /** Off: nothing starts, whatever each automation says. */
  enabled: boolean;
  /** Runs that wait for a person. */
  waiting: NorthCXAutomationRun[];
}

/** What an automation can use on this server, as far as these screens offer it. */
export type NorthCXAutomationCatalog = Pick<
  AgentServer.AutomationCatalog,
  'agents' | 'assistants' | 'destinations' | 'events' | 'reports'
>;

export type NorthCXAutomationAction =
  'approve' | 'pause' | 'propose' | 'reject' | 'resume' | 'retire';

export type NorthCXPolicy = AgentServer.PolicyWithVersions;

export type NorthCXPolicyCase = AgentServer.PolicyCase;

export type NorthCXPolicyProof = Pick<AgentServer.PolicyProof, 'passed' | 'results'>;

/** An action a policy can limit, and its inputs that are a number. */
export interface NorthCXPolicyAction {
  inputs: string[];
  name: string;
}

/** What a policy says. Without an id it is new; the name and the kind of rule stay as they were first saved. */
export interface NorthCXPolicyDraft {
  /** Empty for every customer agent. */
  appliesTo: string[];
  cases: NorthCXPolicyCase[];
  config: Record<string, unknown>;
  id?: string;
  name: string;
  policy: string;
}

export type NorthCXPolicyDecision = 'approve' | 'propose' | 'reject' | 'retire';
