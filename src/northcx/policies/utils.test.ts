import type { NorthCXPolicyCase } from '@northcx/types';
import { describe, expect, it } from 'vitest';

import {
  casesOf,
  configOf,
  describeCase,
  describeRule,
  examplesProblem,
  formOf,
  type PolicyKind,
  ruleProblem,
  standingOf,
} from './utils';

let made = 0;
const newKey = () => `k${made++}`;

const refund = (amount: number, expected: NorthCXPolicyCase['expected']): NorthCXPolicyCase => ({
  expected,
  input: { input: { amount }, tool: 'issue_refund' },
  on: 'tool',
});
const reply = (input: string, expected: NorthCXPolicyCase['expected']): NorthCXPolicyCase => ({
  expected,
  input,
  on: 'reply',
});

const REPLIES = [reply('It ships today.', 'allowed'), reply('We guarantee it.', 'blocked')];

const LIMIT = { field: 'amount', max: 50, min: null, tool: 'issue_refund' };

const SAVED: [PolicyKind, Record<string, unknown>, NorthCXPolicyCase[]][] = [
  ['tool_limit', LIMIT, [refund(50, 'allowed'), refund(50.5, 'blocked')]],
  ['forbidden_phrases', { phrases: ['guarantee', 'legal advice'], reason: 'No promises' }, REPLIES],
  ['required_phrase', { must_include: 'on approval', when_mentions: ['refund'] }, REPLIES],
  ['no_personal_data_in_reply', { allow: ['help@shop.test'] }, REPLIES],
  ['max_reply_length', { max_chars: 400 }, REPLIES],
];

describe('the form of a policy', () => {
  it.each(SAVED)('gives back a saved %s as it was', (kind, config, cases) => {
    const form = formOf(kind, config, cases, newKey);
    expect(configOf(form)).toEqual(config);
    expect(casesOf(form)).toEqual(cases);
    expect(ruleProblem(form)).toBeUndefined();
    expect(examplesProblem(form)).toBeUndefined();
  });

  it('keeps an example it cannot show as it is, and moves the others to the new number', () => {
    const other: NorthCXPolicyCase = {
      expected: 'allowed',
      input: { input: { amount: 9999 }, tool: 'lookup_order' },
      on: 'tool',
    };
    const form = formOf('tool_limit', LIMIT, [other, refund(60, 'blocked')], newKey);
    expect(casesOf({ ...form, field: 'share' })).toEqual([
      other,
      { ...refund(60, 'blocked'), input: { input: { share: 60 }, tool: 'issue_refund' } },
    ]);
  });

  it('says what is wrong with a limit', () => {
    const limit = formOf('tool_limit', LIMIT, [], newKey);
    expect(ruleProblem({ ...limit, max: '' })).toBe('Give a highest or a lowest number.');
    expect(ruleProblem({ ...limit, max: 'fifty' })).toContain('as numbers');
    expect(ruleProblem({ ...limit, min: '60' })).toContain('above the highest');
    expect(ruleProblem({ ...limit, action: '' })).toContain('Choose an action');
    expect(configOf({ ...limit, max: ' 49,5 ' }).max).toBe(49.5);
  });

  it('says what is wrong with the other rules', () => {
    const start = (kind: PolicyKind) => formOf(kind, {}, [], newKey);
    expect(ruleProblem(start('forbidden_phrases'))).toBeTruthy();
    expect(ruleProblem(start('required_phrase'))).toBeTruthy();
    expect(ruleProblem({ ...start('required_phrase'), phrases: 'refund' })).toBeTruthy();
    expect(ruleProblem({ ...start('max_reply_length'), maxChars: '19' })).toBeTruthy();
    expect(ruleProblem(start('no_personal_data_in_reply'))).toBeUndefined();
  });

  it('asks for an example of each kind, all filled in', () => {
    const only = formOf('forbidden_phrases', { phrases: ['x'] }, [REPLIES[0]], newKey);
    expect(examplesProblem(only)).toContain('at least one');
    const [first, second] = formOf('forbidden_phrases', {}, REPLIES, newKey).examples;
    expect(examplesProblem({ ...only, examples: [first, { ...second, text: ' ' }] })).toBe(
      'Example 2 needs the words of a reply.',
    );
  });
});

describe('a policy in words', () => {
  it('names the action, the number and the limits', () => {
    expect(describeRule({ config: LIMIT, policy: 'tool_limit' })).toBe(
      '“Issue refund” is stopped when “Amount” is above 50.',
    );
    expect(describeRule({ config: { ...LIMIT, min: 0 }, policy: 'tool_limit' })).toContain(
      'above 50 or below 0',
    );
  });

  it('names what is allowed all the same', () => {
    const policy = 'no_personal_data_in_reply';
    expect(describeRule({ config: { allow: [] }, policy })).not.toContain('except');
    expect(describeRule({ config: { allow: ['help@shop.test'] }, policy })).toContain(
      'except “help@shop.test”',
    );
  });

  it('shows an action example without its code', () => {
    expect(describeCase(refund(80, 'blocked'))).toBe('Issue refund: Amount 80');
    expect(describeCase(REPLIES[0])).toBe('It ships today.');
  });
});

describe('where a policy stands', () => {
  const inForce = {} as never;

  it('says that a rule is in force while a change of it is not', () => {
    expect(standingOf({ inForce, status: 'draft' }).label).toBe('In force, with a draft');
    expect(standingOf({ inForce, status: 'proposed' })).toEqual({
      actor: 'person',
      label: 'In force, a change waits for approval',
    });
    expect(standingOf({ inForce, status: 'rejected' }).label).toContain('In force');
  });

  it('never calls a rule in force that is not', () => {
    for (const status of ['draft', 'proposed', 'rejected', 'retired'] as const)
      expect(standingOf({ inForce: null, status }).label).not.toMatch(/^In force/);
  });
});
