import { createHash } from 'node:crypto';

import type {
  AgentServer,
  NorthCXApproval,
  NorthCXDecision,
  NorthCXDraft,
  NorthCXDraftDecision,
  NorthCXHandoff,
} from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

/** Deciding also runs the action and the agent's next turn before NorthCX answers. */
const DECISION_TIMEOUT_MS = 120_000;

/**
 * NorthCX sends approvals, hand-offs and drafts with the customer's own identifier, which may be an email
 * address. The browser gets the same one-way name that Customers and the audit log use.
 */
const refOf = (id: string | null) =>
  id ? `cust_${createHash('sha256').update(id).digest('hex').slice(0, 16)}` : null;

const toApproval = <T extends AgentServer.Approval>({ customer_id, input, ...rest }: T) => ({
  ...rest,
  customerRef: refOf(customer_id),
  // The values an action is called with are always an object.
  input: input as Record<string, unknown>,
});

const toHandoff = ({ customerId, ...rest }: AgentServer.Handoff): NorthCXHandoff => ({
  ...rest,
  customerRef: refOf(customerId),
});

const toDraft = ({ customerId, ...rest }: AgentServer.Draft): NorthCXDraft => ({
  ...rest,
  customerRef: refOf(customerId),
});

/** The items by id. An item in both lists is taken from the second. */
const merged = <T extends { id: string }>(first: T[], second: T[]) => [
  ...new Map([...first, ...second].map((item) => [item.id, item])).values(),
];

/** What the agent server offers the inbox tab. */
export class InboxApi extends NorthCXClient {
  approvals = async (): Promise<NorthCXApproval[]> =>
    (await this.request<AgentServer.ApprovalList>('/v1/approvals')).approvals.map(toApproval);

  private listHandoffs = async (query = '') =>
    (await this.request<AgentServer.HandoffList>(`/v1/handoffs${query}`)).handoffs.map(toHandoff);

  /** NorthCX lists the newest first, so old open ones are asked for apart from recent finished ones. */
  handoffs = async () => {
    const [open, recent] = await Promise.all([
      this.listHandoffs('?state=open&limit=1000'),
      this.listHandoffs(),
    ]);
    return merged(open, recent);
  };

  private listDrafts = async (query: string) =>
    (await this.request<AgentServer.DraftList>(`/v1/shadow/drafts${query}`)).drafts.map(toDraft);

  /** Every reply that waits for a person, and the newest of all. */
  drafts = async () => {
    const [waiting, recent] = await Promise.all([
      this.listDrafts('?state=pending&limit=500'),
      this.listDrafts('?newest=true&limit=100'),
    ]);
    return merged(waiting, recent);
  };

  /** Sends the reply, sends the person's own version, or sends nothing. */
  decideDraft = async (id: string, decision: NorthCXDraftDecision) =>
    toDraft(
      await this.request<AgentServer.Draft>(
        `/v1/shadow/drafts/${encodeURIComponent(id)}/decision`,
        decision satisfies AgentServer.ShadowDecisionBody,
        // A person's own words go through the agent's checks, and one of those may ask an AI model.
        { timeout: DECISION_TIMEOUT_MS },
      ),
    );

  decide = async (id: string, approved: boolean, note?: string): Promise<NorthCXDecision> =>
    toApproval(
      await this.request<AgentServer.ApprovalDecision>(
        `/v1/approvals/${encodeURIComponent(id)}/decision`,
        { approved, note } satisfies AgentServer.DecisionBody,
        { timeout: DECISION_TIMEOUT_MS },
      ),
    );

  /** Says whether an interrupted action happened. NorthCX does not run it again. */
  settle = async (id: string, happened: boolean, note: string): Promise<NorthCXDecision> =>
    toApproval(
      await this.request<AgentServer.ApprovalDecision>(
        `/v1/approvals/${encodeURIComponent(id)}/settle`,
        { happened, note } satisfies AgentServer.SettleBody,
        { timeout: DECISION_TIMEOUT_MS },
      ),
    );

  reply = (id: string, text: string) =>
    this.request<AgentServer.HandoffReply>(`/v1/handoffs/${encodeURIComponent(id)}/reply`, {
      text,
    } satisfies AgentServer.ReplyBody);

  resolve = async (id: string, note: string, returnToAgent: boolean) =>
    toHandoff(
      await this.request<AgentServer.Handoff>(`/v1/handoffs/${encodeURIComponent(id)}/resolve`, {
        note,
        returnToAgent,
      } satisfies AgentServer.ResolveBody),
    );
}
