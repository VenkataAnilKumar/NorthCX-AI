import type { NorthCXConversationFilter, NorthCXConversationSummary } from '@northcx/types';

import type { Actor } from './actor';
import { humanize } from './format';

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
