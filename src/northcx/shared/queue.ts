import type { NorthCXApproval, NorthCXHandoff } from '@northcx/types';

import { formatValue, humanize } from './format';

interface QueueItemBase {
  agentId: string | null;
  at: number;
  customerRef: string | null;
  /** The action's own values, for example `Order 1042 · Amount 150`. */
  detail?: string;
  id: string;
  /** A person still has to act. */
  open: boolean;
  reason: string;
  sessionId: string;
  title: string;
}

export type QueueItem =
  | (QueueItemBase & { approval: NorthCXApproval; kind: 'approval' })
  | (QueueItemBase & { handoff: NorthCXHandoff; kind: 'handoff' });

/** One queue of everything agents have passed to people: waiting items oldest first, then finished ones newest first. */
export const buildQueue = (
  approvals: NorthCXApproval[],
  handoffs: NorthCXHandoff[],
): QueueItem[] => {
  const items: QueueItem[] = [
    ...approvals.map((approval) => ({
      agentId: approval.agent_id,
      approval,
      at: approval.created_at,
      customerRef: approval.customerRef,
      detail: Object.entries(approval.input)
        .slice(0, 3)
        .map(([name, value]) => `${humanize(name)} ${formatValue(value)}`)
        .join(' · '),
      id: approval.id,
      kind: 'approval' as const,
      open: approval.state === 'pending' || approval.state === 'interrupted',
      reason:
        approval.state === 'interrupted' ? 'Cut off: check whether it happened' : approval.reason,
      sessionId: approval.session_id,
      title: humanize(approval.tool),
    })),
    ...handoffs.map((handoff) => ({
      agentId: handoff.agentId,
      at: handoff.createdAt,
      customerRef: handoff.customerRef,
      handoff,
      id: handoff.id,
      kind: 'handoff' as const,
      open: handoff.state === 'open',
      reason: handoff.queue ? `${humanize(handoff.queue)} queue` : '',
      sessionId: handoff.sessionId,
      title: handoff.reason,
    })),
  ];
  return items.sort((a, b) => {
    if (a.open !== b.open) return a.open ? -1 : 1;
    return a.open ? a.at - b.at : b.at - a.at;
  });
};
