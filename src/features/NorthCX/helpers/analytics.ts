import type { NorthCXDay, NorthCXRate } from '@lobechat/types';

import { humanize } from './format';

export const PERIODS = [7, 30, 90];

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

export const reasonLabel = (trigger: string) => REASONS[trigger] ?? humanize(trigger);

export interface Change {
  /** Whether it went the way you would want, or nothing when neither way is better. */
  good?: boolean;
  text: string;
}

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

export const seconds = (value: number) =>
  value > 0 && value < 0.1 ? 'under 0.1 s' : `${value.toFixed(value < 10 ? 1 : 0)} s`;

export const outOf = ({ denominator, numerator }: NorthCXRate) => `${numerator} of ${denominator}`;

/** The top of an axis: the next round number that splits into even halves. */
export const axisTop = (largest: number) => {
  if (largest <= 2) return 2;
  const power = 10 ** Math.floor(Math.log10(largest));
  const top = [1, 1.2, 1.6, 2, 4, 6, 8, 10]
    .map((step) => Math.round(step * power))
    .find((value) => value >= largest)!;
  return top % 2 === 0 ? top : top * 2;
};

/** NorthCX counts days in UTC. */
export const dayName = ({ start }: Pick<NorthCXDay, 'start'>, style: 'long' | 'short' = 'short') =>
  new Date(start * 1000).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
    ...(style === 'long' && { weekday: 'long' }),
  });

/** The largest first, as rows. */
export const ranked = (counts: Record<string, number>) =>
  Object.entries(counts).sort(([, a], [, b]) => b - a);
