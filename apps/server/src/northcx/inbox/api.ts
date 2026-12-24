import { createHash } from 'node:crypto';

import type { NorthCXApproval, NorthCXDecision, NorthCXHandoff } from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

/** Deciding also runs the action and the agent's next turn before NorthCX answers. */
const DECISION_TIMEOUT_MS = 120_000;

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

/** What the agent server offers the inbox tab. */
export class InboxApi extends NorthCXClient {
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
}
