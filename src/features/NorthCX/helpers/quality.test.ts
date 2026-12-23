import { describe, expect, it } from 'vitest';

import {
  draftOf,
  failureLabel,
  failureOptions,
  reasonsText,
  type RuleDraft,
  ruleOf,
  ruleProblem,
} from './quality';

const draft = (change: Partial<RuleDraft> = {}): RuleDraft => ({
  check: 'no_errors',
  id: 'r1',
  label: 'No error',
  n: '',
  phrases: '',
  weight: '3',
  ...change,
});

describe('reviewing', () => {
  it('says why a conversation is in the queue, each reason once', () => {
    expect(
      reasonsText([
        'handed to a person: topic',
        'handed to a person: customer_request',
        'rated 2/5',
        'a tool failed',
        'random sample',
      ]),
    ).toBe('Passed to a person · Rated 2 out of 5 · An action failed · Random sample');
  });

  it('offers the mistake about passing to a person that can apply', () => {
    const kinds = (handedOff: boolean) => failureOptions(handedOff).map(({ value }) => value);
    expect(kinds(true)).toContain('unneeded_handoff');
    expect(kinds(true)).not.toContain('missed_handoff');
    expect(kinds(false)).toContain('missed_handoff');
    expect(kinds(false)).not.toContain('unneeded_handoff');
  });

  it('names a kind of mistake it does not know', () => {
    expect(failureLabel('hallucination')).toBe('Made something up');
    expect(failureLabel('new_kind')).toBe('New kind');
  });
});

describe('scorecard rules', () => {
  it('survives being edited without a change', () => {
    const rules = [
      { check: 'rating_at_least', id: 'a', label: 'Rated well', n: 4, weight: 3 },
      { check: 'reply_excludes', id: 'b', label: 'Polite', phrases: ['calm down'], weight: 1 },
      { check: 'no_errors', id: 'c', label: 'No error', weight: 2 },
    ];
    expect(rules.map((rule) => ruleOf(draftOf(rule)))).toEqual(rules);
  });

  it('keeps only what the chosen check uses', () => {
    expect(ruleOf(draft({ n: '4', phrases: 'sorry' }))).toEqual({
      check: 'no_errors',
      id: 'r1',
      label: 'No error',
      weight: 3,
    });
    expect(
      ruleOf(draft({ check: 'reply_includes', phrases: ' sorry \n\nthank you' })),
    ).toMatchObject({ phrases: ['sorry', 'thank you'] });
  });

  it.each([
    [draft(), undefined],
    [draft({ label: ' a ' }), /name/],
    [draft({ weight: '0' }), /Importance/],
    [draft({ weight: '2.5' }), /Importance/],
    [draft({ check: 'rating_at_least', n: '4' }), undefined],
    [draft({ check: 'rating_at_least', n: '6' }), /1 to 5/],
    [draft({ check: 'within_turns' }), /1 to 100/],
    [draft({ check: 'reply_excludes', phrases: '\n' }), /phrases/],
    [draft({ check: 'reply_excludes', phrases: 'calm down' }), undefined],
  ])('checks %o before it is sent', (rule, problem) => {
    if (problem) expect(ruleProblem(rule)).toMatch(problem);
    else expect(ruleProblem(rule)).toBeUndefined();
  });
});
