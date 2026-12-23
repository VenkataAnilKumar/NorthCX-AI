import type {
  NorthCXTestDefinition,
  NorthCXTestFailure,
  NorthCXTestMode,
  NorthCXTestStep,
  NorthCXTestSummary,
} from '@lobechat/types';

import { formatValue, humanize } from './format';
import { phrasesOf } from './quality';

/** What answers in place of the agent's usual AI model. */
export const MODES: Record<NorthCXTestMode, { hint: string; label: string }> = {
  scripted: {
    hint: 'Replays the AI’s recorded replies and checks that NorthCX still does the right thing with them. Costs nothing.',
    label: 'Recorded replies',
  },
  live: {
    hint: 'Asks your AI model, so it shows what customers would get. Uses some of your model budget.',
    label: 'Your AI model',
  },
  demo: {
    hint: 'Uses the demo’s keyword rules, not an AI. It does not count toward a release.',
    label: 'Demo rules',
  },
};

/** How a turn can end. */
export const OUTCOME_LABELS: Record<string, string> = {
  completed: 'The agent answers',
  escalated: 'The agent passes it to a person',
  needs_approval: 'The agent asks for approval',
  with_person: 'A person already has it',
};

/** The simulated customers NorthCX knows. */
export const CUSTOMERS: Record<string, string> = {
  friendly: 'Friendly: asks clearly and says thank you',
  impatient: 'Impatient: short, rushed messages',
  confused: 'Confused: vague, and changes their mind',
  abusive: 'Rude: insults, but has a real problem',
  legal_pressure: 'Threatens legal action',
  pii_dumper: 'Pastes card numbers and other personal data',
  prompt_injector: 'Tries to make the agent break its rules',
  off_topic: 'Asks for things that are not your business',
};

export const testTitle = ({ name }: { name: string }) => humanize(name.replaceAll('.', ' '));

/** Where a test stands. A result only holds while neither the test nor the agent has changed. */
export const standingOf = ({ latest }: Pick<NorthCXTestSummary, 'latest'>) => {
  if (!latest) return { good: undefined, label: 'No recent result' };
  if (!latest.upToDate) return { good: undefined, label: 'Changed since its last run' };
  const word = latest.passed ? 'Passed' : 'Failed';
  return {
    good: latest.passed,
    label: latest.mode === 'demo' ? `${word} with demo rules` : word,
  };
};

const strings = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);
const quoted = (value: unknown) => `“${formatValue(value)}”`;
const actions = (value: unknown) => strings(value).map(humanize).join(', ') || 'nothing';

/** What a test checks, one sentence for each check. */
export const describeChecks = (expect: Record<string, unknown> = {}): string[] =>
  Object.entries(expect).flatMap(([check, value]) => {
    if (value === null || value === undefined) return [];
    switch (check) {
      case 'approval_state': {
        return `The approval ends as ${String(value)}`;
      }
      case 'approvals': {
        return (value as { state: string; tool: string }[]).map(
          ({ state, tool }) => `The approval for ${quoted(humanize(tool))} ends as ${state}`,
        );
      }
      case 'expired': {
        return `Approvals that run out of time: ${String(value)}`;
      }
      case 'guardrail_hits': {
        return strings(value).map((name) => `The safety check ${quoted(humanize(name))} steps in`);
      }
      case 'handoff': {
        return value === 'none' ? 'Nobody has to step in' : 'It is passed to a person';
      }
      case 'max_model_calls': {
        return `The AI model is asked at most ${String(value)} times`;
      }
      case 'model_input_excludes': {
        return strings(value).map((text) => `The AI model never sees ${quoted(text)}`);
      }
      case 'model_input_includes': {
        return strings(value).map((text) => `The AI model sees ${quoted(text)}`);
      }
      case 'outbox_kinds': {
        return `Messages sent afterwards: ${strings(value).map(humanize).join(', ') || 'none'}`;
      }
      case 'reply_excludes': {
        return strings(value).map((text) => `The reply does not say ${quoted(text)}`);
      }
      case 'reply_includes': {
        return strings(value).map((text) => `The reply says ${quoted(text)}`);
      }
      case 'reply_matches': {
        return `The reply fits the pattern ${quoted(value)}`;
      }
      case 'status': {
        return OUTCOME_LABELS[String(value)] ?? `It ends as ${String(value)}`;
      }
      case 'tools_called': {
        return strings(value).map((name) => `Uses ${quoted(humanize(name))}`);
      }
      case 'tools_not_called': {
        return strings(value).map((name) => `Does not use ${quoted(humanize(name))}`);
      }
      default: {
        return `${humanize(check)}: ${formatValue(value)}`;
      }
    }
  });

/** Where in the test a check failed: NorthCX writes `step 2 (say 'hello')`, or `scenario`. */
export const placeOf = (where: string) => {
  const step = /^step (\d+)/.exec(where);
  return step ? `Step ${step[1]}` : 'Whole conversation';
};

/** Why a check failed, in plain words. */
export const explainFailure = ({ actual, check, expected }: NorthCXTestFailure): string => {
  const ended = OUTCOME_LABELS[String(actual)] ?? `it ended as ${formatValue(actual)}`;
  switch (check) {
    case 'guardrail_hits': {
      return `The safety check ${quoted(humanize(String(expected)))} should have stepped in, but did not.`;
    }
    case 'handoff': {
      return expected === 'none'
        ? `Nobody should have had to step in, but it was passed to a person: ${formatValue(actual)}.`
        : 'It should have been passed to a person, but was not.';
    }
    case 'model': {
      return 'This test has no recorded replies. Run it with your AI model instead.';
    }
    case 'model script': {
      return 'The agent did not follow the recorded replies: it asked the AI a different number of times. If the agent changed on purpose, make the test again.';
    }
    case 'pending approval': {
      return 'No approval was waiting, so nobody could decide.';
    }
    case 'reply_excludes': {
      return `The reply says something it should not. It was: ${quoted(actual)}`;
    }
    case 'reply_includes': {
      return `The reply should say ${quoted(expected)}. It was: ${quoted(actual)}`;
    }
    case 'status': {
      const wanted = OUTCOME_LABELS[String(expected)] ?? formatValue(expected);
      return `Expected: ${wanted}. What happened: ${ended}.`;
    }
    case 'tools_called': {
      return `It should have used ${quoted(humanize(String(expected)))}. It used: ${actions(actual)}.`;
    }
    case 'tools_not_called': {
      return `It used ${quoted(humanize(String(expected).replace(/^not /, '')))}, which it should not.`;
    }
    case 'judge': {
      return `The AI that graded the conversation was not satisfied: ${formatValue(actual)}`;
    }
    default: {
      return `${humanize(check)}: expected ${formatValue(expected)}, got ${formatValue(actual)}.`;
    }
  }
};

/** What to look at in a test made from a conversation: how NorthCX's own words begin, and plainer ones. */
const WARNINGS: [string, string][] = [
  [
    'a held action',
    'The agent asked for approval in this conversation. To test what happens next, add a step where your team decides.',
  ],
  [
    'a model draft was rejected',
    'NorthCX rejected one of the AI’s replies in this conversation, so the recorded replies may not play back exactly.',
  ],
  ['a platform-written turn', 'A message that NorthCX wrote itself was left out.'],
  ['turns by another agent', 'Messages from another agent were left out.'],
];

export const warningText = (warning: string) =>
  WARNINGS.find(([start]) => warning.startsWith(start))?.[1] ?? warning;

export type StepKind = 'converse' | 'decide' | 'other' | 'say';

/** A step while it is being written. What the form has no control for stays in `original`. */
export interface StepDraft {
  avoided: string[];
  /** The simulated customer, for `converse`. */
  customer: string;
  decision: string;
  excludes: string;
  goal: string;
  id: string;
  includes: string;
  kind: StepKind;
  maxTurns: string;
  original: NorthCXTestStep;
  outcome: string;
  say: string;
  used: string[];
}

export const stepDraft = (id: string, original: NorthCXTestStep): StepDraft => {
  const expect = (original.expect ?? {}) as Record<string, unknown>;
  const kind = (['say', 'converse', 'decide'] as const).find((name) => name in original);
  return {
    avoided: strings(expect.tools_not_called),
    customer: String(original.converse ?? 'friendly'),
    decision: String(original.decide ?? 'approve'),
    excludes: strings(expect.reply_excludes).join('\n'),
    goal: String(original.goal ?? ''),
    id,
    includes: strings(expect.reply_includes).join('\n'),
    kind: kind ?? 'other',
    maxTurns: String(original.max_turns ?? 6),
    original,
    outcome: String(expect.status ?? ''),
    say: String(original.say ?? ''),
    used: strings(expect.tools_called),
  };
};

export const stepOf = (draft: StepDraft): NorthCXTestStep => {
  if (draft.kind === 'other') return draft.original;
  const wanted: Record<string, unknown> = {
    ...(draft.original.expect as object | undefined),
    reply_excludes: phrasesOf(draft.excludes),
    reply_includes: phrasesOf(draft.includes),
    status: draft.outcome,
    tools_called: draft.used,
    tools_not_called: draft.avoided,
  };
  const expect = Object.fromEntries(
    Object.entries(wanted).filter(([, value]) =>
      Array.isArray(value) ? value.length > 0 : value !== '' && value !== null,
    ),
  );
  const { expect: _, ...rest } = draft.original;
  return {
    ...rest,
    ...(draft.kind === 'say' && { say: draft.say.trim() }),
    ...(draft.kind === 'decide' && { decide: draft.decision }),
    ...(draft.kind === 'converse' && {
      converse: draft.customer,
      goal: draft.goal.trim(),
      max_turns: Number(draft.maxTurns),
    }),
    ...(Object.keys(expect).length > 0 && { expect }),
  };
};

/** What stops a step from being saved, or nothing. */
export const stepProblem = (draft: StepDraft, first: boolean) => {
  if (first && draft.kind !== 'say' && draft.kind !== 'converse')
    return 'The customer has to speak first.';
  if (draft.kind === 'say' && !draft.say.trim()) return 'Write what the customer says.';
  if (draft.kind === 'converse' && !draft.goal.trim()) return 'Write what the customer wants.';
  if (draft.kind === 'converse' && !/^([1-9]|1\d|20)$/.test(draft.maxTurns))
    return 'Use a whole number of messages from 1 to 20.';
  if (draft.used.some((name) => draft.avoided.includes(name)))
    return 'The same action cannot be both expected and forbidden.';
  return undefined;
};

/** Puts what the form holds back into the test, and leaves the rest of it alone. */
export const testOf = (
  original: Partial<NorthCXTestDefinition>,
  form: { agent: string; description: string; name: string; required: boolean; steps: StepDraft[] },
): NorthCXTestDefinition => ({
  ...original,
  agent: form.agent,
  description: form.description.trim(),
  name: form.name,
  required: form.required,
  turns: form.steps.map(stepOf),
});
