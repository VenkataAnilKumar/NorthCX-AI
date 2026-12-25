import type { NorthCXApproval, NorthCXDraft, NorthCXHandoff } from '@northcx/types';

import { formatValue, humanize } from './format';

interface QueueItemBase {
  agentId: string | null;
  at: number;
  customerRef: string | null;
  /** The action's own values, such as `Order 1042 · Amount 150`, or the start of what the customer wrote. */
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
  | (QueueItemBase & { draft: NorthCXDraft; kind: 'draft' })
  | (QueueItemBase & { handoff: NorthCXHandoff; kind: 'handoff' });

const DRAFT_TITLES: Record<NorthCXDraft['state'], string> = {
  edited: 'Reply changed and sent',
  expired: 'Reply not checked in time',
  pending: 'Reply to check',
  rejected: 'Reply not sent',
  sent: 'Reply sent',
};

const MAX_DETAIL = 120;
const shorten = (text: string) =>
  text.length > MAX_DETAIL ? `${text.slice(0, MAX_DETAIL).trimEnd()}…` : text;

/** One queue of everything agents have passed to people: waiting items oldest first, then finished ones newest first. */
export const buildQueue = (
  approvals: NorthCXApproval[],
  handoffs: NorthCXHandoff[],
  drafts: NorthCXDraft[],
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
    ...drafts.map((draft) => ({
      agentId: draft.agentId,
      at: draft.createdAt,
      customerRef: draft.customerRef,
      detail: shorten(draft.customerMessage),
      draft,
      id: draft.id,
      kind: 'draft' as const,
      open: draft.state === 'pending',
      reason: '',
      sessionId: draft.sessionId,
      title: DRAFT_TITLES[draft.state],
    })),
  ];
  return items.sort((a, b) => {
    if (a.open !== b.open) return a.open ? -1 : 1;
    return a.open ? a.at - b.at : b.at - a.at;
  });
};
