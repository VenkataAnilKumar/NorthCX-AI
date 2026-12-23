import type {
  NorthCXAgent,
  NorthCXApproval,
  NorthCXConversation,
  NorthCXConversationFilter,
  NorthCXConversationSummary,
  NorthCXDecision,
  NorthCXHandoff,
  NorthCXOverview,
} from '@lobechat/types';
import { safeParseJSON } from '@lobechat/utils';

const TIMEOUT_MS = 30_000;
/** Deciding also runs the action and the agent's next turn before NorthCX answers. */
const DECISION_TIMEOUT_MS = 120_000;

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

/** Address the MCP connector of this NorthCX server has. */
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
      timeout = TIMEOUT_MS,
    }: { method?: 'DELETE' | 'GET' | 'POST' | 'PUT'; timeout?: number } = {},
  ): Promise<T> {
    const url = new URL(path, this.baseUrl);
    // An id of `..` would name another route.
    if (url.pathname + url.search !== path)
      throw new NorthCXError(404, 'NorthCX has no such item.');

    let response: Response;
    let text: string;
    try {
      response = await fetch(url, {
        body: body === undefined ? undefined : JSON.stringify(body),
        headers: {
          Authorization: `Bearer ${this.key}`,
          ...(body !== undefined && { 'Content-Type': 'application/json' }),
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
        method === 'GET'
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

  me = () => this.request<{ name: string; openMode: boolean; permissions: string[] }>('/v1/me');

  approvals = async () =>
    (await this.request<{ approvals: NorthCXApproval[] }>('/v1/approvals')).approvals;

  private listHandoffs = async (query = '') =>
    (await this.request<{ handoffs: NorthCXHandoff[] }>(`/v1/handoffs${query}`)).handoffs;

  /** NorthCX lists the newest first, so old open ones are asked for apart from recent finished ones. */
  handoffs = async () => {
    const [open, recent] = await Promise.all([
      this.listHandoffs('?state=open&limit=1000'),
      this.listHandoffs(),
    ]);
    return [...new Map([...open, ...recent].map((handoff) => [handoff.id, handoff])).values()];
  };

  agents = async () => (await this.request<{ agents: NorthCXAgent[] }>('/v1/agents')).agents;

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
    if (days) query.set('from', String(Math.floor(Date.now() / 1000) - days * 86_400));
    if (handedOff !== undefined) query.set('handedOff', String(handedOff));
    if (q) query.set('q', q);
    if (status) query.set('status', status);
    if (tag) query.set('tag', tag);
    const { conversations } = await this.request<{ conversations: NorthCXConversationSummary[] }>(
      `/v1/conversations/search?${query}`,
    );
    return { conversations, more: conversations.length >= MAX_CONVERSATIONS };
  };

  tag = (sessionId: string, tag: string, on: boolean) =>
    this.request<{ tags: string[] }>(
      `/v1/sessions/${encodeURIComponent(sessionId)}/tags/${encodeURIComponent(tag)}`,
      undefined,
      { method: on ? 'PUT' : 'DELETE' },
    );

  decide = (id: string, approved: boolean, note?: string) =>
    this.request<NorthCXDecision>(
      `/v1/approvals/${encodeURIComponent(id)}/decision`,
      { approved, note },
      { timeout: DECISION_TIMEOUT_MS },
    );

  reply = (id: string, text: string) =>
    this.request<{ sent: boolean }>(`/v1/handoffs/${encodeURIComponent(id)}/reply`, { text });

  resolve = (id: string, note: string, returnToAgent: boolean) =>
    this.request<NorthCXHandoff>(`/v1/handoffs/${encodeURIComponent(id)}/resolve`, {
      note,
      returnToAgent,
    });
}
