import type { SignalDecisionVerdict } from '@northcx/types';

import type { AgentAccountView } from '@/database/models/agentAccount';
import type { AgentInboxEntry } from '@/database/models/agentInbox';
import { normalizeMailAddress } from '@/database/models/agentMail';

import { isWakeSender } from './config';

const MAIL_RULES_POLICY_ID = 'mail-wake:rules';

/** Revision of the mail-wake pipeline recorded on every decision. Bump when the judgement changes. */
export const MAIL_WAKE_PIPELINE_VERSION = 'mail-wake@1';

/**
 * Local parts that only machines send from: bounces, notification relays, no-reply senders. Mail
 * from them is never a reason to interrupt anyone at once; the digest still reads it.
 */
const AUTOMATED_LOCAL_PART =
  /^(?:no[-_.]?reply|do[-_.]?not[-_.]?reply|mailer[-_.]?daemon|postmaster|bounces?|notifications?|notify|alerts?|newsletters?|news|digest|updates?|marketing|info)(?:[-_.+].*)?$/;

/** What the rules decided about one message. */
export interface MailWakeDecision {
  /** The rule set that took a position; absent for a reply to the agent and when no rule hit. */
  decidedBy?: string;
  /** A reply in a thread the agent wrote to wakes it without any rule. */
  fastPath: boolean;
  reason: string;
  verdict: SignalDecisionVerdict['verdict'];
  verdicts: SignalDecisionVerdict[];
}

const judgeSender = (
  account: AgentAccountView,
  entry: AgentInboxEntry,
  wakeSenders: readonly string[],
): Pick<SignalDecisionVerdict, 'confidence' | 'reason' | 'verdict'> => {
  const from = normalizeMailAddress(entry.from);

  if (from === normalizeMailAddress(account.identifier))
    return { confidence: 1, reason: 'self-message', verdict: 'deny' };
  if (AUTOMATED_LOCAL_PART.test(from.slice(0, from.lastIndexOf('@'))))
    return { confidence: 0.9, reason: 'automated-sender', verdict: 'deny' };
  if (from && isWakeSender(from, wakeSenders))
    return { confidence: 1, reason: 'wake-sender', verdict: 'allow' };

  return { confidence: 0, reason: 'no-rule-hit', verdict: 'abstain' };
};

/**
 * The rules that decide whether a message is worth a run of its own right now.
 *
 * - A reply in a thread the agent itself wrote to always is.
 * - The account's own address and machine senders (no-reply, bounces, notification relays) never
 *   are; they wait for the digest.
 * - A sender the owner listed always is.
 * - Anything else has no opinion here, and an abstaining message waits for the digest:
 *   being able to reach the address is not, by itself, a reason to start a run.
 */
export const judgeMail = (
  account: AgentAccountView,
  entry: AgentInboxEntry,
  { replyToAgent, wakeSenders }: { replyToAgent: boolean; wakeSenders: readonly string[] },
): MailWakeDecision => {
  if (replyToAgent)
    return { fastPath: true, reason: 'reply-to-bot', verdict: 'allow', verdicts: [] };

  const judged = judgeSender(account, entry, wakeSenders);
  const abstained = judged.verdict === 'abstain';

  return {
    decidedBy: abstained ? undefined : MAIL_RULES_POLICY_ID,
    fastPath: false,
    reason: abstained ? 'no-enforcing-opinion' : judged.reason,
    verdict: judged.verdict,
    verdicts: [
      { ...judged, latencyMs: 0, mode: 'enforce', policyId: MAIL_RULES_POLICY_ID, version: 1 },
    ],
  };
};
