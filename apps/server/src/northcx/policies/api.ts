import type {
  AgentServer,
  NorthCXPolicyAction,
  NorthCXPolicyDecision,
  NorthCXPolicyDraft,
  NorthCXPolicyProof,
} from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

const POLICIES = '/v1/org-policies';

const policyPath = (id: string) => `${POLICIES}/${encodeURIComponent(id)}`;

/** What the agent server offers the policies tab. */
export class PoliciesApi extends NorthCXClient {
  policies = async () => (await this.request<AgentServer.PolicyList>(POLICIES)).policies;

  /** The actions of customer agents that take a number. */
  policyActions = async (): Promise<NorthCXPolicyAction[]> =>
    (await this.request<AgentServer.Catalog>('/v1/catalog')).tools
      .filter(({ audience, numericInputs }) => audience === 'customer' && numericInputs.length > 0)
      .map(({ name, numericInputs }) => ({ inputs: numericInputs, name }));

  /** Tries the examples. Nothing is saved. */
  tryPolicy = async ({
    cases,
    config,
    policy,
  }: Pick<NorthCXPolicyDraft, 'cases' | 'config' | 'policy'>): Promise<NorthCXPolicyProof> => {
    const { passed, results } = await this.request<AgentServer.PolicyProof>(`${POLICIES}/prove`, {
      cases,
      config,
      policy,
    });
    return { passed, results };
  };

  /** Saves a draft. What is in force stays in force until a second person approves the draft. */
  savePolicy = async ({ id, name, policy, ...rest }: NorthCXPolicyDraft) => {
    const saved = id
      ? await this.request<AgentServer.Policy>(policyPath(id), rest, { method: 'PUT' })
      : await this.request<AgentServer.Policy>(POLICIES, { ...rest, name, policy });
    return { id: saved.id };
  };

  decidePolicy = async (id: string, decision: NorthCXPolicyDecision, note?: string) => {
    await this.request(`${policyPath(id)}/${decision}`, {
      note,
    } satisfies AgentServer.OrgPolicyDecisionBody);
  };
}
