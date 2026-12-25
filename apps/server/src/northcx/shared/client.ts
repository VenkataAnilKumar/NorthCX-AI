import type { AgentServer } from '@northcx/types';
import { safeParseJSON } from '@northcx/utils';
import { currentReference, REFERENCE_HEADER } from '@northcx/utils/server/reference';

const TIMEOUT_MS = 30_000;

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

export const DAY = 86_400;

export const daysAgo = (days: number) => String(Math.floor(Date.now() / 1000) - days * DAY);

/** Address the MCP connector of this agent server has. */
export const northcxMcpUrl = (baseUrl: string) => new URL('/v1/mcp', baseUrl).toString();

/** Lets the agent server log the number an error on the screen shows. */
export const referenceHeader = () => {
  const reference = currentReference();
  return reference ? { [REFERENCE_HEADER]: reference } : undefined;
};

/** An AI model that runs on the company's own machine can take a while. */
export const MODEL_TIMEOUT_MS = 120_000;

/**
 * Calls the NorthCX API as one person. NorthCX checks the key's permissions,
 * runs the approved action and writes the audit entry; nothing is decided here.
 */
export class NorthCXClient {
  constructor(
    private readonly baseUrl: string,
    private readonly key: string,
  ) {}

  protected async request<T>(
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
          ...referenceHeader(),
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

  me = () => this.request<AgentServer.Me>('/v1/me');

  /** With a pass: puts somebody new on the waiting list, and says whether they have a role. */
  signIn = (person: AgentServer.SignInBody) =>
    this.request<AgentServer.SignIn>('/v1/people/sign-in', person);

  /** Every agent customers can reach. Several tabs list them. */
  agents = async () => (await this.request<AgentServer.AgentList>('/v1/agents')).agents;
}
