import type {
  NorthCXApproval,
  NorthCXConversationFilter,
  NorthCXConversationSummary,
  NorthCXHandoff,
  NorthCXRate,
} from '@northcx/types';

import type { Actor } from '../actor';

/** `issue_refund` → `Issue refund`; `order_id` → `Order`. */
export const humanize = (name: string) => {
  const words = name.replace(/_id$/, '').replaceAll(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const agentName = (id?: string | null) => (id ? `${humanize(id)} agent` : 'Conversation');

export const formatValue = (value: unknown): string =>
  value !== null && typeof value === 'object'
    ? JSON.stringify(value)
    : String(value ?? 'Not given');

export const formatRate = ({ value }: NorthCXRate) =>
  value === null ? 'No data' : `${Math.round(value * 100)}%`;

/** NorthCX times are seconds since 1970. */
export const formatAgo = (seconds: number, now = Date.now()) => {
  const minutes = Math.max(0, Math.floor((now / 1000 - seconds) / 60));
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} h`;
  return `${Math.floor(minutes / (60 * 24))} d`;
};

export const formatTime = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** How a conversation's last turn ended, and the search that finds each kind. */
export const OUTCOMES = {
  agent: {
    actor: 'agent',
    filter: { handedOff: false, status: 'completed' },
    label: 'Answered by the agent',
  },
  approval: {
    actor: 'person',
    filter: { status: 'needs_approval' },
    label: 'Sent for approval',
  },
  failed: { actor: 'neutral', filter: { status: 'failed' }, label: 'Failed' },
  person: { actor: 'person', filter: { handedOff: true }, label: 'Passed to a person' },
} satisfies Record<string, { actor: Actor; filter: NorthCXConversationFilter; label: string }>;

export const outcomeOf = ({
  handedOff,
  lastStatus,
}: Pick<NorthCXConversationSummary, 'handedOff' | 'lastStatus'>): {
  actor: Actor;
  label: string;
} => {
  if (lastStatus === 'failed') return OUTCOMES.failed;
  if (lastStatus === 'needs_approval') return OUTCOMES.approval;
  if (handedOff) return OUTCOMES.person;
  if (lastStatus === 'completed') return OUTCOMES.agent;
  return { actor: 'neutral', label: humanize(lastStatus) };
};

export const DEFAULT_DAYS = 30;

/** The search a page address stands for. */
export const filterFrom = (params: URLSearchParams): NorthCXConversationFilter => {
  const days = Number(params.get('days'));
  const outcome = params.get('outcome') ?? '';
  return {
    agentId: params.get('agent') || undefined,
    days: days >= 1 && days <= 365 ? Math.floor(days) : DEFAULT_DAYS,
    q: params.get('q')?.trim() || undefined,
    tag: params.get('tag') || undefined,
    ...(Object.hasOwn(OUTCOMES, outcome) && OUTCOMES[outcome as keyof typeof OUTCOMES].filter),
  };
};

/** Why an approved action failed, in the action's own words. */
export const failureOf = ({ result, state }: Pick<NorthCXApproval, 'result' | 'state'>) => {
  if (state !== 'failed') return undefined;
  const error = (result as { error?: unknown } | null)?.error;
  return typeof error === 'string' ? error : undefined;
};

/** What is known about an approved action that was cut off because the server stopped. */
export const interruptionOf = ({ result, state }: Pick<NorthCXApproval, 'result' | 'state'>) => {
  if (state !== 'interrupted') return undefined;
  return (result as { started?: unknown } | null)?.started === false
    ? 'The agent server stopped after this was approved and before it started. It should not have happened, but check.'
    : 'The agent server stopped while this was running. It may or may not have happened.';
};

/** Who looked whether an interrupted action happened, and what they found. */
export const checkOf = ({ result }: Pick<NorthCXApproval, 'result'>) => {
  const { checkedBy, checkNote } = (result ?? {}) as { checkedBy?: unknown; checkNote?: unknown };
  return typeof checkedBy === 'string' && typeof checkNote === 'string'
    ? { by: checkedBy, note: checkNote }
    : undefined;
};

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
