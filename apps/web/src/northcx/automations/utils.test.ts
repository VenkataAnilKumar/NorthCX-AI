import type { NorthCXAutomationStep } from '@northcx/types';
import { describe, expect, it } from 'vitest';

import {
  describeStep,
  describeTrigger,
  GATE,
  inOurWords,
  kindsFor,
  readResult,
  standingOf,
  startedBy,
  STARTERS,
  stepDraft,
  stepProblem,
  stepsOf,
  tryCommand,
  withDefaults,
} from './utils';

const CATALOG = {
  agents: ['support'],
  assistants: [],
  destinations: [],
  events: [],
  reports: ['performance', 'quality'],
};
const drafts = (...steps: Partial<NorthCXAutomationStep>[]) =>
  steps.map((step, i) => withDefaults(stepDraft(String(i), step), CATALOG));

describe('automations in words', () => {
  it('names an automation the way the app does', () => {
    expect(inOurWords('A routine needs a second person: that routine is paused')).toBe(
      'An automation needs a second person: that automation is paused',
    );
  });

  it('says when it starts', () => {
    expect(describeTrigger({ everyHours: 24, type: 'schedule' })).toBe('Every day');
    expect(describeTrigger({ everyHours: 5, type: 'schedule' })).toBe('Every 5 hours');
    expect(describeTrigger({ event: 'handoff.created', type: 'event' })).toBe(
      'When a conversation is passed to a person',
    );
  });

  it('describes a step the form cannot change', () => {
    expect(
      describeStep({
        else: { skip: 1 },
        id: 'b',
        kind: 'branch',
        // oxlint-disable-next-line unicorn/no-thenable -- the name NorthCX gives it
        then: 'stop',
        when: 'input.n > 1',
      }),
    ).toEqual({
      detail: 'input.n > 1',
      title: 'Look at the result: if this is so, it stops, else it skips 1 step',
    });
    expect(
      describeStep({ do: { kind: 'tool', tool: 'lookup_order' }, id: 'f', kind: 'foreach' }).title,
    ).toBe('For each item, use “Lookup order”');
  });

  it('says that a change to a running automation is only a draft', () => {
    const base = { paused: false, status: 'draft' as const };
    expect(standingOf({ ...base, version: 1 }).label).toBe('Draft');
    expect(standingOf({ ...base, version: 2 }).label).toBe('Draft of a change');
    expect(standingOf({ paused: true, status: 'published', version: 1 }).label).toBe('Paused');
  });
});

it('says who or what started a run', () => {
  expect(startedBy({ by: 'ann', trigger: 'manual' })).toBe('Started by ann');
  expect(startedBy({ by: 'web shop', trigger: 'webhook' })).toBe('Called by web shop');
});

it('shows a call to the address of the automation', () => {
  expect(tryCommand('on-order')).toContain(
    'curl "$SERVER/v1/automations/on-order/hook" \\\n  -H "Authorization: Bearer $KEY"',
  );
});

describe('readResult', () => {
  it('turns a report into names and values', () => {
    const output = JSON.stringify({
      counts: { handoffTime: 'From the hand-off being opened' },
      days: 7,
      passRate: { denominator: 18, numerator: 13, value: 0.7222 },
      report: 'performance',
      team: { handoffTime: { count: 2, medianSeconds: 600, p90Seconds: null }, openNow: 1 },
    });
    expect(readResult(output).facts).toEqual([
      { name: 'Days', value: '7' },
      { name: 'Passed', value: '72%, 13 of 18' },
      { name: 'Time to finish a hand-off, count', value: '2' },
      { name: 'Time to finish a hand-off, usual', value: '10 minutes' },
      { name: 'Time to finish a hand-off, slowest 1 in 10', value: 'No data' },
      { name: 'Open now', value: '1' },
    ]);
  });

  it('keeps what an assistant wrote, and a cut-off report, as text', () => {
    expect(readResult('All is well.')).toEqual({ text: 'All is well.' });
    expect(readResult('{"days": 7, "te')).toEqual({ text: '{"days": 7, "te' });
    expect(readResult('42')).toEqual({ text: '42' });
  });

  it('keeps verdicts on conversations apart', () => {
    const criteria = [{ failed: 1, passed: 4, text: 'It is polite', unusable: 0 }];
    expect(readResult(JSON.stringify({ conversations: 5, criteria }))).toEqual({
      facts: [{ name: 'Conversations judged', value: '5' }],
      judged: criteria,
    });
  });
});

describe('the form', () => {
  it('gives back the steps it was given', () => {
    const steps: NorthCXAutomationStep[] = [
      { agent: 'support', id: 'tests', kind: 'simulate', mode: 'live' },
      { ...GATE, id: 'g' },
      { id: 'a', kind: 'alert', severity: 'critical', text: 'Tests failed' },
      { approver: { role: 'admin' }, ask: 'Send it?', id: 'p', kind: 'person', maxWaitHours: 4 },
      { id: 'n', kind: 'notify', to: 'team' },
      { args: { order_id: '1' }, id: 't', kind: 'tool', tool: 'lookup_order' },
      { days: 7, id: 'r', kind: 'report', report: 'quality' },
    ];
    expect(stepsOf(drafts(...steps))).toEqual(steps);
  });

  it('gives new steps ids that no other step has', () => {
    const ids = stepsOf(drafts({ id: 'step-1', kind: 'report' }, {}, {})).map(({ id }) => id);
    expect(ids).toEqual(['step-1', 'step-2', 'step-3']);
  });

  it('offers only what the server can do', () => {
    expect(kindsFor(CATALOG, 'schedule')).toEqual([
      'report',
      'simulate',
      'gate',
      'criteria',
      'alert',
      'person',
    ]);
    expect(kindsFor(CATALOG, 'event')).toContain('tag');
    expect(kindsFor(CATALOG, 'webhook')).toContain('tag');
  });

  it('wants a person before anything is sent out', () => {
    const report = { id: 'r', kind: 'report' };
    const person = { ask: 'Send it?', id: 'p', kind: 'person' };
    const notify = { id: 'n', kind: 'notify', to: 'team' };
    expect(stepProblem(drafts(report, notify, person), 1)).toMatch(/person agrees/);
    expect(stepProblem(drafts(report, person, notify), 2)).toBeUndefined();
  });

  it.each([
    [{ days: 91, kind: 'report' }, '1 to 90 days'],
    [{ ask: 'Fine to send?', kind: 'person', maxWaitHours: 0 }, '1 to 72 hours'],
    [{ criteria: ['Too short'], kind: 'criteria' }, '10 to 200'],
    [{ kind: 'alert', text: 'See {{previous}}' }, 'cannot use'],
    [{ kind: 'tag', tag: 'Low rating' }, 'without spaces'],
    [GATE, 'right after'],
  ])('refuses %o', (step, problem) => {
    expect(stepProblem(drafts(step), 0)).toContain(problem);
  });

  it('starts from examples that need no repair', () => {
    for (const { definition } of STARTERS) {
      const steps = drafts(...definition.steps);
      expect(steps.map((_, i) => stepProblem(steps, i)).filter(Boolean)).toEqual([]);
      expect(steps.every(({ kind }) => kind !== 'other')).toBe(true);
    }
  });
});
