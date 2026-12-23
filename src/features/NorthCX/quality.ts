import type { NorthCXRule } from '@lobechat/types';

import { humanize } from './format';

/** The kinds of mistake NorthCX counts, in the words a reviewer sees. */
const FAILURES: Record<string, string> = {
  wrong_answer: 'Gave a wrong answer',
  hallucination: 'Made something up',
  missed_policy: 'Did not follow a policy',
  tool_misuse: 'Used an action wrongly',
  bad_tone: 'Wrong tone',
  missed_handoff: 'Should have passed it to a person',
  unneeded_handoff: 'Passed it to a person without need',
  slow: 'Too slow',
  other: 'Something else',
};

export const failureLabel = (kind: string) => FAILURES[kind] ?? humanize(kind);

/** What can have gone wrong: the two about passing to a person depend on whether it was. */
export const failureOptions = (handedOff: boolean) =>
  Object.entries(FAILURES)
    .filter(([kind]) => kind !== (handedOff ? 'missed_handoff' : 'unneeded_handoff'))
    .map(([value, label]) => ({ label, value }));

const reasonText = (reason: string) => {
  if (reason.startsWith('handed to a person')) return 'Passed to a person';
  const rating = /^rated (\d)\/5$/.exec(reason);
  if (rating) return `Rated ${rating[1]} out of 5`;
  if (reason === 'a tool failed') return 'An action failed';
  if (reason === 'a check blocked something') return 'A safety check stepped in';
  return humanize(reason);
};

/** Why conversations are in the review queue, each reason once. */
export const reasonsText = (reasons: string[]) => [...new Set(reasons.map(reasonText))].join(' · ');

interface Check {
  label: string;
  /** The number it needs, if any. */
  number?: { label: string; max: number; min: number };
  phrases?: boolean;
}

/** What a scorecard rule can check, all from what NorthCX recorded about the conversation. */
export const CHECKS: Record<string, Check> = {
  no_tool_errors: { label: 'No action failed' },
  no_errors: { label: 'No error occurred' },
  no_guardrail_blocks: { label: 'No safety check blocked a reply' },
  no_handoff: { label: 'Not passed to a person' },
  rating_at_least: {
    label: 'The customer’s rating is at least',
    number: { label: 'Lowest rating that passes', max: 5, min: 1 },
  },
  within_turns: {
    label: 'Finished within a number of messages',
    number: { label: 'Most customer messages', max: 100, min: 1 },
  },
  reply_excludes: { label: 'The last reply avoids certain words', phrases: true },
  reply_includes: { label: 'The last reply has one of certain words', phrases: true },
};

/** A rule while it is being written: numbers and phrases as typed. */
export interface RuleDraft {
  check: string;
  id: string;
  label: string;
  n: string;
  phrases: string;
  weight: string;
}

export const draftOf = ({ check, id, label, n, phrases, weight }: NorthCXRule): RuleDraft => ({
  check,
  id,
  label,
  n: n === undefined ? '' : String(n),
  phrases: phrases?.join('\n') ?? '',
  weight: String(weight),
});

/** One phrase on each line. */
export const phrasesOf = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

/** Only what the chosen check uses is kept. */
export const ruleOf = ({ check, id, label, n, phrases, weight }: RuleDraft): NorthCXRule => ({
  check,
  id,
  label: label.trim(),
  ...(CHECKS[check]?.number && { n: Number(n) }),
  ...(CHECKS[check]?.phrases && { phrases: phrasesOf(phrases) }),
  weight: Number(weight),
});

export const isWholeNumber = (text: string, min: number, max: number) =>
  /^\d+$/.test(text) && Number(text) >= min && Number(text) <= max;

/** What stops a rule from being saved, or nothing. */
export const ruleProblem = (draft: RuleDraft) => {
  const { number, phrases } = CHECKS[draft.check] ?? {};
  if (draft.label.trim().length < 3) return 'Give the rule a name of at least 3 characters.';
  if (number && !isWholeNumber(draft.n, number.min, number.max))
    return `Use a whole number from ${number.min} to ${number.max}.`;
  if (phrases) {
    const lines = phrasesOf(draft.phrases);
    if (lines.length === 0 || lines.length > 20 || lines.some((p) => p.length < 2 || p.length > 80))
      return 'Write 1 to 20 phrases, one on each line, of 2 to 80 characters.';
  }
  if (!isWholeNumber(draft.weight, 1, 10)) return 'Importance is a whole number from 1 to 10.';
  return undefined;
};
