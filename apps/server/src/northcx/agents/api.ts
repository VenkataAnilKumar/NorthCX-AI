import type {
  NorthCXAction,
  NorthCXAgentSpec,
  NorthCXAgentVersion,
  NorthCXAgentVersionDetail,
  NorthCXChecklist,
  NorthCXLiveAgent,
  NorthCXOverview,
  NorthCXReleaseDecision,
  NorthCXReleaseOutcome,
  NorthCXReleaseRequest,
  NorthCXReleaseRequests,
  NorthCXTryAnswer,
  NorthCXTryTurn,
} from '@northcx/types';

import { type Me, MODEL_TIMEOUT_MS, NorthCXClient } from '@/server/northcx/shared/client';

const SIGNED_IN = 'sso: ';

/** How NorthCX writes down who asked for a release: a person who signs in by name, anyone else by key. */
const principalOf = ({ keyId, name }: Me) =>
  keyId ? (name.startsWith(SIGNED_IN) ? name : `key:${keyId}`) : 'open';

const agentPath = (id: string) => `/v1/agents/${encodeURIComponent(id)}`;

/** What the agent server offers the agents tab. */
export class AgentsApi extends NorthCXClient {
  overview = () => this.request<NorthCXOverview>('/v1/insights/overview');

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

  private keyNames = async () => {
    const { keys } = await this.request<{ keys: { id: string; name: string }[] }>('/v1/keys');
    return new Map(keys.map(({ id, name }) => [`key:${id}`, name]));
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
      { timeout: MODEL_TIMEOUT_MS },
    );
    return { reply, status, toolsCalled };
  };
}
