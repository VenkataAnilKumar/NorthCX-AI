import { describe, expect, it } from 'vitest';

import {
  describeChecks,
  explainFailure,
  placeOf,
  standingOf,
  stepDraft,
  stepOf,
  stepProblem,
  testOf,
  warningText,
} from './simulations';

const failure = (check: string, expected: unknown, actual: unknown) =>
  explainFailure({ actual, check, expected, where: 'scenario' });

describe('standingOf', () => {
  const latest = { at: 1, mode: 'scripted', passed: true, runId: 'r', upToDate: true } as const;

  it('only trusts a result while nothing has changed', () => {
    expect(standingOf({}).label).toBe('No recent result');
    expect(standingOf({ latest })).toEqual({ good: true, label: 'Passed' });
    expect(standingOf({ latest: { ...latest, passed: false } }).good).toBe(false);
    expect(standingOf({ latest: { ...latest, upToDate: false } })).toEqual({
      good: undefined,
      label: 'Changed since its last run',
    });
  });

  it('says when only the demo rules passed it', () => {
    expect(standingOf({ latest: { ...latest, mode: 'demo' } }).label).toContain('demo rules');
  });
});

describe('describeChecks', () => {
  it('says each check in words, and shows one it does not know', () => {
    expect(
      describeChecks({
        approvals: [{ state: 'approved', tool: 'issue_refund' }],
        handoff: 'none',
        new_check: 3,
        reply_includes: ['delivered', '1042'],
        reply_matches: null,
        status: 'needs_approval',
        tools_not_called: ['issue_refund'],
      }),
    ).toEqual([
      'The approval for “Issue refund” ends as approved',
      'Nobody has to step in',
      'New check: 3',
      'The reply says “delivered”',
      'The reply says “1042”',
      'The agent asks for approval',
      'Does not use “Issue refund”',
    ]);
    expect(describeChecks()).toEqual([]);
  });
});

describe('explainFailure', () => {
  it('says what was expected and what happened', () => {
    expect(failure('status', 'completed', 'escalated')).toBe(
      'Expected: The agent answers. What happened: The agent passes it to a person.',
    );
    expect(failure('tools_called', 'lookup_order', [])).toBe(
      'It should have used “Lookup order”. It used: nothing.',
    );
    expect(failure('tools_not_called', 'not issue_refund', ['issue_refund'])).toContain(
      'used “Issue refund”, which it should not',
    );
    expect(failure('model', 'a usable model', 'no scripted model')).toContain(
      'no recorded replies',
    );
    expect(failure('guardrail_hits', 'no-card-numbers', [])).toContain('“No card numbers”');
    expect(failure('max_model_calls', '<= 2', 3)).toBe('Max model calls: expected <= 2, got 3.');
  });

  it('names the step', () => {
    expect(placeOf("step 12 (say 'hello')")).toBe('Step 12');
    expect(placeOf('scenario')).toBe('Whole conversation');
  });
});

describe('warningText', () => {
  it('uses plain words, and keeps a warning it does not know', () => {
    expect(
      warningText("a held action needs a 'decide' step with the reviewer's decision"),
    ).toContain('your team decides');
    expect(warningText('something new')).toBe('something new');
  });
});

describe('steps', () => {
  it('gives back a step it did not change', () => {
    for (const step of [
      { say: 'Hi' },
      {
        expect: {
          guardrail_hits: ['pii'],
          reply_includes: ['a', 'b'],
          status: 'completed',
          tools_called: ['lookup_order'],
        },
        say: 'Hi',
      },
      { by: 'Ana', decide: 'reject', expect: { approval_state: 'rejected' }, note: 'No' },
      { converse: 'abusive', goal: 'A refund', lines: ['Hey'], max_turns: 3 },
      { expect: { expired: 1 }, expire_approvals: true },
    ])
      expect(stepOf(stepDraft('a', step))).toEqual(step);
  });

  it('changes what the form holds and keeps the rest', () => {
    const draft = stepDraft('a', {
      expect: { guardrail_hits: ['pii'], status: 'completed' },
      say: 'Hi',
    });

    expect(
      stepOf({ ...draft, excludes: ' sorry \n\n', outcome: '', say: ' Bye ', used: ['x'] }),
    ).toEqual({
      expect: { guardrail_hits: ['pii'], reply_excludes: ['sorry'], tools_called: ['x'] },
      say: 'Bye',
    });
  });

  it('says what stops a step from being saved', () => {
    const say = stepDraft('a', { say: 'Hi' });
    const decide = stepDraft('b', { decide: 'approve' });
    const converse = stepDraft('c', { converse: 'friendly', goal: 'A refund' });

    expect(stepProblem(say, true)).toBeUndefined();
    expect(stepProblem(decide, false)).toBeUndefined();
    expect(stepProblem(converse, true)).toBeUndefined();
    expect(stepProblem(decide, true)).toContain('speak first');
    expect(stepProblem({ ...say, say: ' ' }, true)).toContain('what the customer says');
    expect(stepProblem({ ...converse, goal: '' }, true)).toContain('what the customer wants');
    expect(stepProblem({ ...converse, maxTurns: '21' }, true)).toContain('1 to 20');
    expect(stepProblem({ ...say, avoided: ['x'], used: ['x'] }, true)).toContain('both');
  });
});

describe('testOf', () => {
  it('keeps the recorded replies and other settings', () => {
    const original = {
      agent: 'a',
      expect: { handoff: 'none' },
      model: [{ text: 'Hi' }],
      tags: ['x'],
    };

    expect(
      testOf(original, {
        agent: 'support',
        description: ' Why ',
        name: 'late-order',
        required: true,
        steps: [stepDraft('a', { say: 'Hi' })],
      }),
    ).toEqual({
      ...original,
      agent: 'support',
      description: 'Why',
      name: 'late-order',
      required: true,
      turns: [{ say: 'Hi' }],
    });
  });
});
