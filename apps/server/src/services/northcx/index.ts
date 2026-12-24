import { createHash } from 'node:crypto';

import type {
  NorthCXAccessKey,
  NorthCXAccessKeyInput,
  NorthCXAction,
  NorthCXAgent,
  NorthCXAgentSpec,
  NorthCXAgentVersion,
  NorthCXAgentVersionDetail,
  NorthCXAnalytics,
  NorthCXApproval,
  NorthCXAuditCheck,
  NorthCXAuditEntry,
  NorthCXAuditFilter,
  NorthCXAuditPage,
  NorthCXAutomation,
  NorthCXAutomationAction,
  NorthCXAutomationCatalog,
  NorthCXAutomationDefinition,
  NorthCXAutomationDetail,
  NorthCXAutomationRun,
  NorthCXAutomations,
  NorthCXChecklist,
  NorthCXCoachingNote,
  NorthCXConversation,
  NorthCXConversationFilter,
  NorthCXConversationSummary,
  NorthCXCrawl,
  NorthCXCrawlSchedule,
  NorthCXCustomer,
  NorthCXCustomerNote,
  NorthCXCustomerTarget,
  NorthCXDay,
  NorthCXDecision,
  NorthCXErasure,
  NorthCXHandoff,
  NorthCXKnowledgeDocument,
  NorthCXKnowledgeDocumentText,
  NorthCXKnowledgeSource,
  NorthCXLiveAgent,
  NorthCXNewAccessKey,
  NorthCXOpinion,
  NorthCXOrderMatches,
  NorthCXOverview,
  NorthCXPassage,
  NorthCXQualityResults,
  NorthCXReleaseDecision,
  NorthCXReleaseOutcome,
  NorthCXReleaseRequest,
  NorthCXReleaseRequests,
  NorthCXReviewInput,
  NorthCXReviewItem,
  NorthCXSaveStatus,
  NorthCXScorecard,
  NorthCXScorecardInput,
  NorthCXSearchIndex,
  NorthCXTest,
  NorthCXTestDefinition,
  NorthCXTestDraft,
  NorthCXTestRequest,
  NorthCXTestRun,
  NorthCXTestRunSummary,
  NorthCXTests,
  NorthCXTryAnswer,
  NorthCXTryTurn,
  NorthCXWebsites,
  NorthCXWebsiteSettings,
} from '@northcx/types';
import { safeParseJSON } from '@northcx/utils';

const TIMEOUT_MS = 30_000;
/** Deciding also runs the action and the agent's next turn before NorthCX answers. */
const DECISION_TIMEOUT_MS = 120_000;
/** An AI model that runs on the company's own machine can take a while. */
const OPINION_TIMEOUT_MS = 120_000;
/** NorthCX answers once every test has run. Node gives up on any answer after 300 seconds. */
const TEST_RUN_TIMEOUT_MS = 290_000;
/** NorthCX gives itself 25 seconds to read a PDF, after the upload. */
const IMPORT_TIMEOUT_MS = 60_000;
/** A customer can have many conversations, with files. */
const PRIVACY_TIMEOUT_MS = 120_000;

export class NorthCXError extends Error {
  constructor(
    readonly status: number,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'NorthCXError';
  }
}

/** The most conversations NorthCX returns for one search. */
const MAX_CONVERSATIONS = 200;
/** The most conversations NorthCX lists for review at once. */
const MAX_REVIEWS = 200;
/** How many of the newest runs are searched for each test's latest result. */
const RECENT_RUNS = 10;
/** How many audit entries are read at a time. */
const AUDIT_PAGE = 50;
/** The most documents NorthCX lists at once. */
const MAX_DOCUMENTS = 1000;

type FromNorthCX<T> = Omit<T, 'customerRef'> & {
  customer_id?: string | null;
  customerId?: string | null;
};

/**
 * NorthCX sends approvals and hand-offs with the customer's own identifier, which may be an email
 * address. The browser gets the same one-way name that Customers and the audit log use.
 */
const hideCustomer = <T extends { customerRef: string | null }>(item: FromNorthCX<T>) => {
  const { customer_id, customerId, ...rest } = item;
  const id = customer_id ?? customerId;
  const customerRef = id
    ? `cust_${createHash('sha256').update(id).digest('hex').slice(0, 16)}`
    : null;
  return { ...rest, customerRef } as unknown as T;
};

interface Me {
  /** The only agents this key is for, if it is limited to some. */
  agents: string[] | null;
  keyId: string | null;
  name: string;
  openMode: boolean;
  permissions: string[];
}

const SIGNED_IN = 'sso: ';

/** How NorthCX writes down who asked for a release: a person who signs in by name, anyone else by key. */
const principalOf = ({ keyId, name }: Me) =>
  keyId ? (name.startsWith(SIGNED_IN) ? name : `key:${keyId}`) : 'open';

const DAY = 86_400;

const daysAgo = (days: number) => String(Math.floor(Date.now() / 1000) - days * DAY);

const automationPath = (id: string) => `/v1/automations/${encodeURIComponent(id)}`;

const automationRunPath = (id: string) => `/v1/automation-runs/${encodeURIComponent(id)}`;

const agentPath = (id: string) => `/v1/agents/${encodeURIComponent(id)}`;

const testPath = (name: string) => `/v1/simulations/scenarios/${encodeURIComponent(name)}`;

const documentPath = (sourceId: string, externalId: string) =>
  `/v1/knowledge/sources/${encodeURIComponent(sourceId)}/documents/${encodeURIComponent(externalId)}`;

/** Address the MCP connector of this agent server has. */
export const northcxMcpUrl = (baseUrl: string) => new URL('/v1/mcp', baseUrl).toString();

/**
 * Calls the NorthCX API as one person. NorthCX checks the key's permissions,
 * runs the approved action and writes the audit entry; nothing is decided here.
 */
export class NorthCXService {
  constructor(
    private readonly baseUrl: string,
    private readonly key: string,
  ) {}

  private async request<T>(
    path: string,
    body?: unknown,
    {
      method = body === undefined ? 'GET' : 'POST',
      readOnly = method === 'GET',
      timeout = TIMEOUT_MS,
    }: { method?: 'DELETE' | 'GET' | 'POST' | 'PUT'; readOnly?: boolean; timeout?: number } = {},
  ): Promise<T> {
    const url = new URL(path, this.baseUrl);
    // An id of `..` would name another route.
    if (url.pathname + url.search !== path)
      throw new NorthCXError(404, 'NorthCX has no such item.');

    let response: Response;
    let text: string;
    try {
      response = await fetch(url, {
        body:
          body === undefined || body instanceof Uint8Array
            ? (body as Uint8Array<ArrayBuffer> | undefined)
            : JSON.stringify(body),
        headers: {
          Authorization: `Bearer ${this.key}`,
          ...(body !== undefined && {
            'Content-Type':
              body instanceof Uint8Array ? 'application/octet-stream' : 'application/json',
          }),
        },
        method,
        redirect: 'error',
        signal: AbortSignal.timeout(timeout),
      });
      text = await response.text();
    } catch (error) {
      const reason =
        (error as Error).name === 'TimeoutError'
          ? `NorthCX did not answer within ${timeout / 1000} seconds.`
          : 'Could not reach NorthCX. Check that its server is running and that NORTHCX_API_URL is its exact address.';
      throw new NorthCXError(
        503,
        readOnly
          ? reason
          : `${reason} Your action may still have gone through: check before you try again.`,
        { cause: error },
      );
    }

    const data = safeParseJSON<{ error?: { message?: string } }>(text);
    if (!response.ok)
      throw new NorthCXError(
        response.status,
        data?.error?.message ?? `NorthCX answered with status ${response.status}`,
      );
    if (!data)
      throw new NorthCXError(
        502,
        'The server at NORTHCX_API_URL did not answer like NorthCX. Check the address.',
      );
    return data as T;
  }

  me = () => this.request<Me>('/v1/me');

  approvals = async () =>
    (
      await this.request<{ approvals: FromNorthCX<NorthCXApproval>[] }>('/v1/approvals')
    ).approvals.map(hideCustomer<NorthCXApproval>);

  private listHandoffs = async (query = '') =>
    (
      await this.request<{ handoffs: FromNorthCX<NorthCXHandoff>[] }>(`/v1/handoffs${query}`)
    ).handoffs.map(hideCustomer<NorthCXHandoff>);

  /** NorthCX lists the newest first, so old open ones are asked for apart from recent finished ones. */
  handoffs = async () => {
    const [open, recent] = await Promise.all([
      this.listHandoffs('?state=open&limit=1000'),
      this.listHandoffs(),
    ]);
    return [...new Map([...open, ...recent].map((handoff) => [handoff.id, handoff])).values()];
  };

  agents = async () => (await this.request<{ agents: NorthCXAgent[] }>('/v1/agents')).agents;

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
      get<NorthCXOverview>('overview', from, now),
      // Up to the same time of day, so that a day that has only begun is compared with as much.
      get<NorthCXOverview>('overview', from - days * DAY, now - days * DAY),
      get<{ points: NorthCXDay[] }>('timeseries', from, now),
      get<NorthCXAnalytics['gaps']>('gaps', from, now),
    ]);
    return { days: points, gaps, previous, summary };
  };

  overview = () => this.request<NorthCXOverview>('/v1/insights/overview');

  conversation = (sessionId: string) =>
    this.request<NorthCXConversation>(`/v1/sessions/${encodeURIComponent(sessionId)}/transcript`);

  conversations = async ({
    agentId,
    days,
    handedOff,
    q,
    status,
    tag,
  }: NorthCXConversationFilter) => {
    const query = new URLSearchParams({ limit: String(MAX_CONVERSATIONS) });
    if (agentId) query.set('agent', agentId);
    if (days) query.set('from', daysAgo(days));
    if (handedOff !== undefined) query.set('handedOff', String(handedOff));
    if (q) query.set('q', q);
    if (status) query.set('status', status);
    if (tag) query.set('tag', tag);
    const { conversations } = await this.request<{ conversations: NorthCXConversationSummary[] }>(
      `/v1/conversations/search?${query}`,
    );
    return { conversations, more: conversations.length >= MAX_CONVERSATIONS };
  };

  customersEnabled = async () =>
    (await this.request<{ enabled: boolean }>('/v1/customers/settings')).enabled;

  setCustomersEnabled = (enabled: boolean) =>
    this.request<{ enabled: boolean }>('/v1/customers/settings', { enabled }, { method: 'PUT' });

  // Customers are named in the body, never in an address, so that they stay out of access logs.
  customer = (target: NorthCXCustomerTarget) =>
    this.request<NorthCXCustomer>('/v1/customers/lookup', target, { readOnly: true });

  findOrder = (orderNumber: string) =>
    this.request<NorthCXOrderMatches>('/v1/customers/find', { orderNumber }, { readOnly: true });

  /** The identifier in full. NorthCX keeps the reason in its audit log. */
  revealCustomer = (target: NorthCXCustomerTarget, reason: string) =>
    this.request<{ id: string }>('/v1/customers/reveal', { ...target, reason }, { readOnly: true });

  addCustomerNote = (target: NorthCXCustomerTarget, note: string) =>
    this.request<NorthCXCustomerNote>('/v1/customers/notes', { ...target, note });

  deleteCustomerNote = (target: NorthCXCustomerTarget, id: string) =>
    this.request<{ deleted: boolean }>(
      `/v1/customers/notes/${encodeURIComponent(id)}/delete`,
      target,
    );

  removeCustomerFact = (target: NorthCXCustomerTarget, id: string, reason: string) =>
    this.request<{ removed: boolean }>(`/v1/customers/facts/${encodeURIComponent(id)}/remove`, {
      ...target,
      reason,
    });

  /** Everything NorthCX holds about a customer, unmasked and with the files they sent. */
  exportCustomer = (target: NorthCXCustomerTarget, reason: string) =>
    this.request<Record<string, unknown>>(
      '/v1/privacy/export',
      { ...target, reason },
      { readOnly: true, timeout: PRIVACY_TIMEOUT_MS },
    );

  eraseCustomer = (target: NorthCXCustomerTarget, reason: string) =>
    this.request<NorthCXErasure>(
      '/v1/privacy/erase',
      { ...target, reason },
      { timeout: PRIVACY_TIMEOUT_MS },
    );

  eraseConversation = (sessionId: string) =>
    this.request<Pick<NorthCXErasure, 'removed'>>(
      `/v1/privacy/sessions/${encodeURIComponent(sessionId)}`,
      undefined,
      { method: 'DELETE' },
    );

  tag = (sessionId: string, tag: string, on: boolean) =>
    this.request<{ tags: string[] }>(
      `/v1/sessions/${encodeURIComponent(sessionId)}/tags/${encodeURIComponent(tag)}`,
      undefined,
      { method: on ? 'PUT' : 'DELETE' },
    );

  decide = async (id: string, approved: boolean, note?: string) =>
    hideCustomer<NorthCXDecision>(
      await this.request(
        `/v1/approvals/${encodeURIComponent(id)}/decision`,
        { approved, note },
        { timeout: DECISION_TIMEOUT_MS },
      ),
    );

  /** Says whether an interrupted action happened. NorthCX does not run it again. */
  settle = async (id: string, happened: boolean, note: string) =>
    hideCustomer<NorthCXDecision>(
      await this.request(
        `/v1/approvals/${encodeURIComponent(id)}/settle`,
        { happened, note },
        { timeout: DECISION_TIMEOUT_MS },
      ),
    );

  reply = (id: string, text: string) =>
    this.request<{ sent: boolean }>(`/v1/handoffs/${encodeURIComponent(id)}/reply`, { text });

  resolve = async (id: string, note: string, returnToAgent: boolean) =>
    hideCustomer<NorthCXHandoff>(
      await this.request(`/v1/handoffs/${encodeURIComponent(id)}/resolve`, { note, returnToAgent }),
    );

  /** Conversations that need a look, most worrying first, or those that have had one. */
  reviewQueue = async ({
    agentId,
    days,
    reviewed,
  }: {
    agentId?: string;
    days: number;
    reviewed: boolean;
  }) => {
    // The scorecard sets how many ordinary conversations join the flagged ones.
    const sample = reviewed ? 1 : (await this.scorecard()).sample;
    const query = new URLSearchParams({
      from: daysAgo(days),
      includeReviewed: String(reviewed),
      limit: String(MAX_REVIEWS),
      sample: String(sample),
    });
    if (agentId) query.set('agent', agentId);
    const { queue } = await this.request<{ queue: NorthCXReviewItem[] }>(
      `/v1/reviews/queue?${query}`,
    );
    return {
      items: reviewed ? queue.filter(({ review }) => review) : queue,
      more: queue.length >= MAX_REVIEWS,
    };
  };

  review = (sessionId: string, review: NorthCXReviewInput) =>
    this.request<{ saved: boolean }>(
      `/v1/sessions/${encodeURIComponent(sessionId)}/review`,
      review,
      { method: 'PUT' },
    );

  qualityResults = async (days: number): Promise<NorthCXQualityResults> => {
    const [reviews, scores, calibration] = await Promise.all([
      this.request<NorthCXQualityResults['reviews']>(
        `/v1/insights/review-quality?from=${daysAgo(days)}`,
      ),
      this.request<NorthCXQualityResults['scores']>(`/v1/quality/scorecards?days=${days}`),
      this.request<NorthCXQualityResults['calibration']>(`/v1/quality/calibration?days=${days}`),
    ]);
    return { calibration, reviews, scores };
  };

  scorecard = () => this.request<NorthCXScorecard>('/v1/quality/rubric');

  saveScorecard = (scorecard: NorthCXScorecardInput) =>
    this.request<NorthCXScorecard>('/v1/quality/rubric', scorecard, { method: 'PUT' });

  resetScorecard = () =>
    this.request<{ reset: boolean }>('/v1/quality/rubric', undefined, { method: 'DELETE' });

  /** Asks the AI model. NorthCX sends it the conversation with personal data masked. */
  opinion = (sessionId: string) =>
    this.request<NorthCXOpinion>(
      '/v1/quality/judge',
      { sessionId },
      { timeout: OPINION_TIMEOUT_MS },
    );

  tests = async (): Promise<NorthCXTests> => {
    const [{ managedAvailable, modes, scenarios }, agents, runs] = await Promise.all([
      this.request<{
        managedAvailable: boolean;
        modes: NorthCXTests['modes'];
        scenarios: {
          agent: string;
          description: string;
          digest: string;
          name: string;
          required: boolean;
        }[];
      }>('/v1/simulations/scenarios'),
      this.agents(),
      this.testRuns(RECENT_RUNS).then((recent) =>
        Promise.all(recent.map(({ id }) => this.testRun(id))),
      ),
    ]);
    const live = new Map(agents.map(({ digest, id }) => [id, digest]));

    return {
      canSave: managedAvailable,
      checks: await Promise.all(agents.map((agent) => this.releaseCheck(agent))),
      modes,
      tests: scenarios.map(({ agent, description, digest, name, required }) => {
        const results = runs.flatMap(({ createdAt, id, mode, results }) =>
          results
            .filter((result) => result.name === name)
            .map(({ agent_digest, passed, scenario_digest }) => ({
              at: createdAt,
              mode,
              passed,
              runId: id,
              upToDate: scenario_digest === digest && agent_digest === live.get(agent),
            })),
        );
        // A newer run may have been for a version that is not live.
        const latest = results.find(({ upToDate }) => upToDate) ?? results[0];
        return { agent, description, latest, name, required };
      }),
    };
  };

  private releaseCheck = async ({ id, version }: NorthCXAgent) => {
    const query = new URLSearchParams({ agent: id });
    if (version !== null) query.set('version', String(version));
    const { gates } = await this.request<{ gates: NorthCXTests['checks'] }>(
      `/v1/simulations/gate?${query}`,
    );
    const { agent, covered, reasons, required, satisfied } = gates[0];
    return { agent, covered, reasons, required, satisfied };
  };

  test = (name: string) => this.request<NorthCXTest>(testPath(name));

  createTest = (scenario: NorthCXTestDefinition) =>
    this.request<{ name: string }>('/v1/simulations/scenarios', { scenario });

  updateTest = (scenario: NorthCXTestDefinition) =>
    this.request<{ name: string }>(testPath(scenario.name), { scenario }, { method: 'PUT' });

  deleteTest = (name: string) =>
    this.request<{ deleted: boolean }>(testPath(name), undefined, { method: 'DELETE' });

  /** NorthCX masks personal data in the draft, and records in the audit log that it was made. */
  draftTest = (sessionId: string) =>
    this.request<NorthCXTestDraft>(`/v1/sessions/${encodeURIComponent(sessionId)}/scenario-draft`);

  testRuns = async (limit = 50) =>
    (await this.request<{ runs: NorthCXTestRunSummary[] }>(`/v1/simulations/runs?limit=${limit}`))
      .runs;

  testRun = (id: string) =>
    this.request<NorthCXTestRun>(`/v1/simulations/runs/${encodeURIComponent(id)}`);

  /**
   * Runs every test, or those whose name contains `only`, on the given version of an agent or else the
   * live one. Grading by an AI needs a real model; NorthCX notes where it was left out, and does not
   * count that test toward a release.
   */
  runTests = async ({ agent, mode, only, version }: NorthCXTestRequest) => {
    const number = version ?? (await this.agents()).find(({ id }) => id === agent)?.version;
    return this.request<NorthCXTestRunSummary>(
      '/v1/simulations/runs',
      // Without a version, NorthCX uses the server's own file, for the tests of every agent.
      { mode, only, skipJudge: mode !== 'live', ...(number && { agent, version: number }) },
      { timeout: TEST_RUN_TIMEOUT_MS },
    );
  };

  /** Everything this agent server lets an agent do. */
  actions = async () => (await this.request<{ tools: NorthCXAction[] }>('/v1/catalog')).tools;

  liveAgent = (id: string) => this.request<NorthCXLiveAgent>(`${agentPath(id)}/live`);

  agentVersions = async (id: string) =>
    (await this.request<{ versions: NorthCXAgentVersion[] }>(`${agentPath(id)}/versions`)).versions;

  agentVersion = (id: string, number: number) =>
    this.request<NorthCXAgentVersionDetail>(`${agentPath(id)}/versions/${number}`);

  /** Saves a new version. Customers do not get it until it is released. */
  saveAgent = (spec: NorthCXAgentSpec, note?: string) =>
    this.request<NorthCXAgentVersionDetail>(`${agentPath(spec.id)}/versions`, { note, spec });

  releaseChecklist = (id: string, number: number) =>
    this.request<NorthCXChecklist>(`${agentPath(id)}/versions/${number}/checklist`);

  /** NorthCX checks again that the version may go live, whatever the checklist said. */
  releaseAgent = async (
    id: string,
    version: number,
    environment: 'production' | 'staging',
  ): Promise<NorthCXReleaseOutcome> => {
    const { status } = await this.request<{ status?: string }>(`${agentPath(id)}/releases`, {
      environment,
      version,
    });
    return { waiting: status === 'pending' };
  };

  /** Releases that need a second person, newest first: all of one agent's, or without one those still waiting. */
  releaseRequests = async (agent?: string): Promise<NorthCXReleaseRequests> => {
    const me = await this.me();
    // NorthCX does not show this list to a key that is limited to some agents.
    if (me.agents) return { requests: [], secondPerson: [] };

    const query = new URLSearchParams(agent ? { agent } : { status: 'pending' });
    const { requests, required } = await this.request<{
      requests: (Omit<NorthCXReleaseRequest, 'mine' | 'requestedBy' | 'version'> & {
        kind: string;
        requestedBy: string;
        version: number | null;
      })[];
      required: string[];
    }>(`/v1/release-requests?${query}`);
    const names =
      requests.length > 0 && me.permissions.includes('keys:manage')
        ? await this.keyNames()
        : new Map<string, string>();
    const principal = principalOf(me);

    return {
      requests: requests.flatMap(({ kind, requestedBy, version, ...request }) =>
        // The other kind moves whatever is in staging. These screens release a version by its number.
        kind === 'publish' && version !== null
          ? {
              agent: request.agent,
              createdAt: request.createdAt,
              decisionNote: request.decisionNote,
              environment: request.environment,
              id: request.id,
              mine: requestedBy === principal,
              requestedBy: requestedBy.startsWith(SIGNED_IN)
                ? requestedBy.slice(SIGNED_IN.length)
                : (names.get(requestedBy) ?? null),
              status: request.status,
              version,
            }
          : [],
      ),
      secondPerson: required,
    };
  };

  private listKeys = async () =>
    (await this.request<{ keys: Omit<NorthCXAccessKey, 'mine'>[] }>('/v1/keys')).keys;

  private keyNames = async () =>
    new Map((await this.listKeys()).map(({ id, name }) => [`key:${id}`, name]));

  /** Newest first, with those that no longer work. */
  accessKeys = async (): Promise<NorthCXAccessKey[]> => {
    const [keys, { keyId }] = await Promise.all([this.listKeys(), this.me()]);
    return keys.map((key) => ({ ...key, mine: key.id === keyId }));
  };

  createAccessKey = async (input: NorthCXAccessKeyInput): Promise<NorthCXNewAccessKey> => {
    const { id, key, name } = await this.request<{ id: string; key: string; name: string }>(
      '/v1/keys',
      input,
    );
    return { id, name, secret: key };
  };

  /** It stops working at once and cannot be brought back. NorthCX refuses to remove the last admin key. */
  removeAccessKey = async (id: string) => {
    await this.request(`/v1/keys/${encodeURIComponent(id)}/revoke`, {});
  };

  /** NorthCX refuses an approval by the person who asked, and checks the version again before it goes live. */
  decideRelease = async (id: string, decision: NorthCXReleaseDecision, note?: string) => {
    await this.request(`/v1/release-requests/${encodeURIComponent(id)}/${decision}`, { note });
  };

  /** Goes back to a version that was live before, or without one to what was live before this one. */
  rollBackAgent = (id: string, toVersion?: number) =>
    this.request<{ version: number | null }>(`${agentPath(id)}/rollback`, { toVersion });

  /** Answers one message in a sandbox: nothing is saved, and actions are only simulated. */
  tryAgent = async (
    spec: NorthCXAgentSpec,
    history: NorthCXTryTurn[],
    message: string,
  ): Promise<NorthCXTryAnswer> => {
    const { reply, status, toolsCalled } = await this.request<NorthCXTryAnswer>(
      `${agentPath(spec.id)}/try`,
      { history, message, spec },
      { timeout: OPINION_TIMEOUT_MS },
    );
    return { reply, status, toolsCalled };
  };

  automations = async (): Promise<NorthCXAutomations> => {
    const [{ automations, enabled }, { runs }] = await Promise.all([
      this.request<{ automations: NorthCXAutomation[]; enabled: boolean }>('/v1/automations'),
      this.request<{ runs: NorthCXAutomationRun[] }>('/v1/automation-runs?status=waiting'),
    ]);
    return { automations, enabled, waiting: runs };
  };

  /** What automations can use here. NorthCX also lists what these screens do not offer. */
  automationCatalog = async (): Promise<NorthCXAutomationCatalog> => {
    const { agents, assistants, destinations, events, reports } =
      await this.request<NorthCXAutomationCatalog>('/v1/automations-catalog');
    return { agents, assistants, destinations, events, reports };
  };

  automation = (id: string) => this.request<NorthCXAutomationDetail>(automationPath(id));

  /** The newest 30 runs. */
  automationRuns = async (id: string) =>
    (await this.request<{ runs: NorthCXAutomationRun[] }>(`${automationPath(id)}/runs`)).runs;

  automationRun = (id: string) => this.request<NorthCXAutomationRun>(automationRunPath(id));

  /** Saves a draft. It does nothing until it is sent for approval and a second person agrees. */
  saveAutomation = async (definition: NorthCXAutomationDefinition, isNew: boolean) => {
    const { id, version } = isNew
      ? await this.request<NorthCXAutomation>('/v1/automations', { definition })
      : await this.request<NorthCXAutomation>(
          automationPath(definition.id),
          { definition },
          { method: 'PUT' },
        );
    return { id, version };
  };

  changeAutomation = async (id: string, action: NorthCXAutomationAction, note?: string) => {
    await this.request(`${automationPath(id)}/${action}`, { note });
  };

  /** NorthCX answers as soon as the run has started. */
  runAutomation = async (id: string) => {
    const run = await this.request<NorthCXAutomationRun>(`${automationPath(id)}/run`, {});
    return { id: run.id };
  };

  answerAutomationRun = (id: string, approve: boolean, note?: string) =>
    this.request<NorthCXAutomationRun>(`${automationRunPath(id)}/decision`, { approve, note });

  /** Off stops every automation, and running ones at their next step. */
  switchAutomations = (enabled: boolean) =>
    this.request<{ enabled: boolean }>('/v1/automation-settings', { enabled }, { method: 'PUT' });

  /** Newest first. `before` continues after the last entry of the page before. */
  auditLog = async ({
    action,
    actor,
    before,
  }: NorthCXAuditFilter & { before?: number }): Promise<NorthCXAuditPage> => {
    const query = new URLSearchParams({ limit: String(AUDIT_PAGE) });
    if (action) query.set('action', action);
    if (actor) query.set('actor_name', actor);
    if (before) query.set('before', String(before));
    const { entries } = await this.request<{ entries: NorthCXAuditEntry[] }>(`/v1/audit?${query}`);
    return { entries, more: entries.length >= AUDIT_PAGE };
  };

  auditNames = () => this.request<{ actions: string[]; actors: string[] }>('/v1/audit/names');

  /** NorthCX goes through the whole log. */
  checkAuditLog = () =>
    this.request<NorthCXAuditCheck>('/v1/audit/verify', undefined, { timeout: 120_000 });

  coachingNotes = async (sessionId?: string) =>
    (
      await this.request<{ notes: NorthCXCoachingNote[] }>(
        `/v1/quality/coaching${sessionId ? `?${new URLSearchParams({ sessionId })}` : ''}`,
      )
    ).notes;

  addCoachingNote = (note: { about: string; note: string; sessionId: string }) =>
    this.request<NorthCXCoachingNote>('/v1/quality/coaching', note);

  deleteCoachingNote = (id: string) =>
    this.request<{ deleted: boolean }>(
      `/v1/quality/coaching/${encodeURIComponent(id)}`,
      undefined,
      {
        method: 'DELETE',
      },
    );

  knowledgeSources = async () =>
    (await this.request<{ sources: NorthCXKnowledgeSource[] }>('/v1/knowledge/sources')).sources;

  createKnowledgeSource = (source: { id: string; name: string; staleAfterDays?: number }) =>
    this.request<{ id: string }>('/v1/knowledge/sources', source);

  /** `null` days: its documents never go out of date. */
  changeKnowledgeSource = ({
    id,
    ...settings
  }: {
    id: string;
    name: string;
    staleAfterDays: number | null;
  }) =>
    this.request<{ id: string }>(`/v1/knowledge/sources/${encodeURIComponent(id)}`, settings, {
      method: 'PUT',
    });

  deleteKnowledgeSource = (id: string) =>
    this.request<{ documents: number }>(
      `/v1/knowledge/sources/${encodeURIComponent(id)}`,
      undefined,
      { method: 'DELETE' },
    );

  documents = async ({ sourceId, stale }: { sourceId?: string; stale?: boolean }) => {
    const query = new URLSearchParams({ limit: String(MAX_DOCUMENTS) });
    if (sourceId) query.set('source', sourceId);
    if (stale) query.set('stale', 'true');
    const { documents } = await this.request<{ documents: NorthCXKnowledgeDocument[] }>(
      `/v1/knowledge/documents?${query}`,
    );
    return { documents, more: documents.length >= MAX_DOCUMENTS };
  };

  document = (sourceId: string, externalId: string) =>
    this.request<NorthCXKnowledgeDocumentText>(documentPath(sourceId, externalId));

  /** A person has just been through the text, so it counts as right from now. */
  saveDocument = (
    sourceId: string,
    externalId: string,
    { text, title, url }: { text: string; title: string; url?: string },
  ) =>
    this.request<{ status: NorthCXSaveStatus }>(
      documentPath(sourceId, externalId),
      { sourceUpdatedAt: Date.now() / 1000, text, title, url },
      { method: 'PUT' },
    );

  deleteDocument = (sourceId: string, externalId: string) =>
    this.request<{ deleted: boolean }>(documentPath(sourceId, externalId), undefined, {
      method: 'DELETE',
    });

  /** NorthCX names the document after the file, so the same file name replaces the earlier one. */
  importFile = (sourceId: string, filename: string, file: Uint8Array) =>
    this.request<{ status: NorthCXSaveStatus }>(
      `/v1/knowledge/sources/${encodeURIComponent(sourceId)}/import?${new URLSearchParams({ filename })}`,
      file,
      { timeout: IMPORT_TIMEOUT_MS },
    );

  searchKnowledge = async (question: string, sourceId?: string) => {
    const query = new URLSearchParams({ q: question });
    if (sourceId) query.set('source', sourceId);
    return (await this.request<{ passages: NorthCXPassage[] }>(`/v1/knowledge/search?${query}`))
      .passages;
  };

  searchIndex = () => this.request<NorthCXSearchIndex>('/v1/knowledge/index');

  websites = async (): Promise<NorthCXWebsites> => {
    const [{ crawls, enabled }, { schedules }] = await Promise.all([
      this.request<{ crawls: NorthCXCrawl[]; enabled: boolean }>('/v1/knowledge/crawls'),
      this.request<{ schedules: NorthCXCrawlSchedule[] }>('/v1/knowledge/schedules'),
    ]);
    return { crawls, enabled, schedules };
  };

  readWebsite = (sourceId: string, settings: NorthCXWebsiteSettings) =>
    this.request<NorthCXCrawl>(
      `/v1/knowledge/sources/${encodeURIComponent(sourceId)}/crawl`,
      settings,
    );

  scheduleWebsite = (sourceId: string, settings: NorthCXWebsiteSettings, everyHours: number) =>
    this.request<NorthCXCrawlSchedule>(
      `/v1/knowledge/sources/${encodeURIComponent(sourceId)}/schedule`,
      { ...settings, everyHours },
    );

  enableSchedule = (id: string, enabled: boolean) =>
    this.request<{ enabled: boolean }>(
      `/v1/knowledge/schedules/${encodeURIComponent(id)}/enabled`,
      { enabled },
    );

  deleteSchedule = (id: string) =>
    this.request<{ deleted: boolean }>(
      `/v1/knowledge/schedules/${encodeURIComponent(id)}`,
      undefined,
      { method: 'DELETE' },
    );
}
