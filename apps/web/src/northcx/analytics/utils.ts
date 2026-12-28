import type { Change } from '@/northcx/shared/Figure';
import { humanize } from '@/northcx/shared/format';

/** Why conversations reached a person, by NorthCX's own names. */
const REASONS: Record<string, string> = {
  abuse: 'The customer was abusive, made threats or sent spam',
  agent_handoff: 'The agent could not help',
  approval_expired: 'Nobody decided on an approval in time',
  budget_exceeded: 'The AI budget was used up',
  customer_request: 'The customer asked for a person',
  forced_topic: 'The subject always goes to a person',
  input_blocked: 'A safety check stopped the customer’s message',
  model_error: 'The AI model could not be reached',
  step_limit: 'The agent took too many steps',
  supervisor_rejections: 'Your team kept rejecting the agent’s actions',
};

/** A company policy counts under its own name. */
export const checkLabel = (name: string) =>
  name.startsWith('org:') ? `Policy “${name.slice(4)}”` : humanize(name);

export const reasonLabel = (trigger: string) => REASONS[trigger] ?? humanize(trigger);

interface ChangeOptions {
  /** Which way is better, if either. */
  better?: 'higher' | 'lower';
  days: number;
  /** How to say the size of the difference. */
  format?: (size: number) => string;
  /** What to call more and less of it. */
  words?: [more: string, less: string];
}

/** How a figure moved since the period before, in words. */
export const changeOf = (
  now: number | null,
  before: number | null,
  { better, days, format = String, words = ['higher', 'lower'] }: ChangeOptions,
): Change | undefined => {
  if (now === null || before === null) return undefined;
  const size = format(Math.abs(now - before));
  const than = `than the ${days} days before`;
  // Two values can differ by less than what is shown.
  if (now === before || size === format(0)) return { text: `The same as the ${days} days before` };
  const higher = now > before;
  return {
    good: better && higher === (better === 'higher'),
    text: `${size} ${words[higher ? 0 : 1]} ${than}`,
  };
};

export const points = (size: number) => {
  const rounded = Math.round(size * 100);
  return `${rounded} ${rounded === 1 ? 'point' : 'points'}`;
};

/** The largest first, as rows. */
export const ranked = (counts: Record<string, number>) =>
  Object.entries(counts).sort(([, a], [, b]) => b - a);
