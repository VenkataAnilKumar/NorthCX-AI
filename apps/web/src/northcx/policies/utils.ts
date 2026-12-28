import type { NorthCXPolicy, NorthCXPolicyCase } from '@northcx/types';

import { formatValue, humanize, phrasesOf } from '@/northcx/shared/format';

export const KINDS = {
  forbidden_phrases: {
    hint: 'Replies with any of these words are stopped, such as a promise you do not make.',
    name: 'Words an agent may not use',
  },
  max_reply_length: {
    hint: 'Replies longer than this are stopped.',
    name: 'The longest reply',
  },
  no_personal_data_in_reply: {
    hint: 'Replies with an email address, a phone number or a US social security number are stopped.',
    name: 'No personal details in replies',
  },
  required_phrase: {
    hint: 'When a reply is about something, it must also say something, such as “subject to approval” with a refund.',
    name: 'Words an agent must add',
  },
  tool_limit: {
    hint: 'An action is stopped when a number in it is too high or too low, such as a refund above 500.',
    name: 'A limit on an action',
  },
};

export type PolicyKind = keyof typeof KINDS;

export const isKind = (policy: string): policy is PolicyKind => Object.hasOwn(KINDS, policy);

/** An example as someone types it. */
export interface Example {
  expected: NorthCXPolicyCase['expected'];
  /** One this form cannot change, such as an example with a second input. It is kept as it is. */
  fixed?: NorthCXPolicyCase;
  key: string;
  text: string;
}

/** The form: everything is text until it is saved. */
export interface PolicyForm {
  action: string;
  examples: Example[];
  field: string;
  kind: PolicyKind;
  max: string;
  maxChars: string;
  min: string;
  mustInclude: string;
  /** Settings this form does not show. */
  other: Record<string, unknown>;
  phrases: string;
}

const lines = (value: unknown) => (Array.isArray(value) ? value.join('\n') : '');

const textOf = (value: unknown) => (value === null || value === undefined ? '' : String(value));

const isLimitCase = ({ input, on }: NorthCXPolicyCase, config: Record<string, unknown>) => {
  if (on !== 'tool' || !input || typeof input !== 'object') return false;
  const { input: values, tool } = input as { input?: Record<string, unknown>; tool?: unknown };
  const field = String(config.field);
  return (
    tool === config.tool &&
    !!values &&
    Object.keys(values).length === 1 &&
    typeof values[field] === 'number'
  );
};

/** A saved policy, or the start of a new one, as a form. */
export const formOf = (
  kind: PolicyKind,
  config: Record<string, unknown>,
  cases: NorthCXPolicyCase[],
  newKey: () => string,
): PolicyForm => {
  const {
    allow,
    field,
    max,
    max_chars: maxChars,
    min,
    must_include: mustInclude,
    phrases,
    tool,
    when_mentions: whenMentions,
    ...other
  } = config;
  return {
    action: textOf(tool),
    examples: cases.map((item): Example => {
      const { expected, input, on } = item;
      const key = newKey();
      if (kind !== 'tool_limit' && on === 'reply') return { expected, key, text: textOf(input) };
      if (kind === 'tool_limit' && isLimitCase(item, config))
        return {
          expected,
          key,
          text: textOf((input as { input: Record<string, unknown> }).input[String(config.field)]),
        };
      return { expected, fixed: item, key, text: '' };
    }),
    field: textOf(field),
    kind,
    max: textOf(max),
    maxChars: textOf(maxChars),
    min: textOf(min),
    mustInclude: textOf(mustInclude),
    other,
    phrases: lines(phrases ?? whenMentions ?? allow),
  };
};

/** A number someone typed: null when empty, undefined when it is not one. */
const numberOf = (text: string) => {
  const typed = text.trim().replace(',', '.');
  if (!typed) return null;
  return /^-?\d+(\.\d+)?$/.test(typed) ? Number(typed) : undefined;
};

export const configOf = ({
  action,
  field,
  kind,
  max,
  maxChars,
  min,
  mustInclude,
  other,
  phrases,
}: PolicyForm): Record<string, unknown> => {
  switch (kind) {
    case 'forbidden_phrases': {
      return { ...other, phrases: phrasesOf(phrases) };
    }
    case 'max_reply_length': {
      return { ...other, max_chars: Number(maxChars) };
    }
    case 'no_personal_data_in_reply': {
      return { ...other, allow: phrasesOf(phrases) };
    }
    case 'required_phrase': {
      return { ...other, must_include: mustInclude.trim(), when_mentions: phrasesOf(phrases) };
    }
    case 'tool_limit': {
      return { ...other, field, max: numberOf(max), min: numberOf(min), tool: action };
    }
  }
};

export const casesOf = ({ action, examples, field, kind }: PolicyForm): NorthCXPolicyCase[] =>
  examples.map(({ expected, fixed, text }) => {
    if (fixed) return fixed;
    return kind === 'tool_limit'
      ? { expected, input: { input: { [field]: numberOf(text) }, tool: action }, on: 'tool' }
      : { expected, input: text.trim(), on: 'reply' };
  });

/** What is still wrong with the rule itself. */
export const ruleProblem = (form: PolicyForm): string | undefined => {
  switch (form.kind) {
    case 'forbidden_phrases': {
      return phrasesOf(form.phrases).length === 0
        ? 'Write at least one word or phrase.'
        : undefined;
    }
    case 'max_reply_length': {
      return /^\d+$/.test(form.maxChars.trim()) && Number(form.maxChars) >= 20
        ? undefined
        : 'Give a whole number of 20 or more.';
    }
    case 'no_personal_data_in_reply': {
      return undefined;
    }
    case 'required_phrase': {
      if (phrasesOf(form.phrases).length === 0) return 'Write at least one word to look for.';
      return form.mustInclude.trim() ? undefined : 'Write what the reply must also say.';
    }
    case 'tool_limit': {
      if (!form.action || !form.field) return 'Choose an action and the number to limit.';
      const max = numberOf(form.max);
      const min = numberOf(form.min);
      if (max === undefined || min === undefined) return 'Write the limits as numbers, such as 50.';
      if (max === null && min === null) return 'Give a highest or a lowest number.';
      return max !== null && min !== null && min > max
        ? 'The lowest number is above the highest.'
        : undefined;
    }
  }
};

/** What is still wrong with the examples. */
export const examplesProblem = ({ examples, kind }: PolicyForm): string | undefined => {
  const at = examples.findIndex(
    ({ fixed, text }) => !fixed && (kind === 'tool_limit' ? numberOf(text) == null : !text.trim()),
  );
  if (at >= 0)
    return `Example ${at + 1} needs ${kind === 'tool_limit' ? 'a number' : 'the words of a reply'}.`;
  const expects = (what: Example['expected']) => examples.some(({ expected }) => expected === what);
  return expects('allowed') && expects('blocked')
    ? undefined
    : 'Give at least one example that is allowed and one that is stopped.';
};

const quoted = (value: unknown) =>
  (Array.isArray(value) ? value : [value]).map((one) => `“${one}”`).join(', ');

/** The rule in one sentence. */
export const describeRule = ({
  config,
  policy,
}: Pick<NorthCXPolicy, 'config' | 'policy'>): string => {
  switch (policy) {
    case 'forbidden_phrases': {
      return `A reply may not say ${quoted(config.phrases)}.`;
    }
    case 'max_reply_length': {
      return `A reply may have at most ${Number(config.max_chars).toLocaleString('en-US')} characters.`;
    }
    case 'no_personal_data_in_reply': {
      const allowed = Array.isArray(config.allow) && config.allow.length > 0;
      return `A reply may not have an email address, a phone number or a US social security number${allowed ? `, except ${quoted(config.allow)}` : ''}.`;
    }
    case 'required_phrase': {
      return `A reply that mentions ${quoted(config.when_mentions)} must also say ${quoted(config.must_include)}.`;
    }
    case 'tool_limit': {
      const bounds = [
        config.max != null && `above ${config.max}`,
        config.min != null && `below ${config.min}`,
      ].filter(Boolean);
      return `“${humanize(String(config.tool))}” is stopped when “${humanize(String(config.field))}” is ${bounds.join(' or ')}.`;
    }
    default: {
      return humanize(policy);
    }
  }
};

export const describeCase = ({ input, on }: { input: unknown; on: string | null }): string => {
  if (on !== 'tool' || !input || typeof input !== 'object') return formatValue(input);
  const { input: values = {}, tool } = input as { input?: Record<string, unknown>; tool?: string };
  const given = Object.entries(values)
    .map(([name, value]) => `${humanize(name)} ${formatValue(value)}`)
    .join(', ');
  return `${humanize(String(tool))}: ${given || 'nothing given'}`;
};

export const OUTCOME = { allowed: 'Allowed', blocked: 'Stopped' };

type Standing = { actor: 'agent' | 'neutral' | 'person'; label: string };

/** Where the newest version stands, and whether an earlier one is in force meanwhile. */
export const standingOf = ({
  inForce,
  status,
}: Pick<NorthCXPolicy, 'inForce' | 'status'>): Standing => {
  if (status === 'active') return { actor: 'agent', label: 'In force' };
  if (status === 'proposed')
    return {
      actor: 'person',
      label: inForce ? 'In force, a change waits for approval' : 'Waiting for approval',
    };
  if (inForce)
    return {
      actor: 'agent',
      label:
        status === 'rejected' ? 'In force, a change was not approved' : 'In force, with a draft',
    };
  if (status === 'rejected') return { actor: 'neutral', label: 'Not approved' };
  if (status === 'retired') return { actor: 'neutral', label: 'No longer in force' };
  return { actor: 'neutral', label: 'Draft' };
};
