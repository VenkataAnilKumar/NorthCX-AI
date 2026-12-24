import type { NorthCXApproval, NorthCXHandoff } from '@northcx/types';
import { describe, expect, it } from 'vitest';

import {
  buildQueue,
  checkOf,
  failureOf,
  filterFrom,
  formatAgo,
  formatRate,
  formatValue,
  humanize,
  interruptionOf,
  outcomeOf,
} from './format';

const approval = (id: string, created_at: number, state = 'pending') =>
  ({
    created_at,
    id,
    input: { amount: 150, order_id: '1042' },
    state,
    tool: 'issue_refund',
  }) as unknown as NorthCXApproval;
const handoff = (id: string, createdAt: number, state = 'open') =>
  ({
    createdAt,
    id,
    queue: 'general',
    reason: 'Customer asked for a person',
    state,
  }) as NorthCXHandoff;

describe('NorthCX formatting', () => {
  it('turns tool and field names into words', () => {
    expect(humanize('issue_refund')).toBe('Issue refund');
    expect(humanize('order_id')).toBe('Order');
  });

  it('shows missing and nested values without inventing any', () => {
    expect(formatValue(null)).toBe('Not given');
    expect(formatValue(0)).toBe('0');
    expect(formatValue({ a: 1 })).toBe('{"a":1}');
    expect(formatRate({ denominator: 0, numerator: 0, value: null })).toBe('No data');
    expect(formatRate({ denominator: 4, numerator: 1, value: 0.25 })).toBe('25%');
  });

  it('gives the reason only for a failed action', () => {
    expect(failureOf({ result: { error: 'Too much' }, state: 'failed' })).toBe('Too much');
    expect(failureOf({ result: null, state: 'failed' })).toBeUndefined();
    expect(failureOf({ result: { error: 'Too much' }, state: 'executed' })).toBeUndefined();
  });

  it('says what is known about an action that was cut off, and what a person found', () => {
    expect(interruptionOf({ result: { started: true }, state: 'interrupted' })).toContain(
      'may or may not have happened',
    );
    expect(interruptionOf({ result: { started: false }, state: 'interrupted' })).toContain(
      'before it started',
    );
    expect(interruptionOf({ result: { started: true }, state: 'executing' })).toBeUndefined();
    expect(checkOf({ result: { checkedBy: 'Ana', checkNote: 'Paid' } })).toEqual({
      by: 'Ana',
      note: 'Paid',
    });
    expect(checkOf({ result: { result: { refunded: 5 } } })).toBeUndefined();
  });

  it('keeps an action that was cut off in the queue until someone has checked it', () => {
    const [first, second] = buildQueue(
      [approval('cut', 5, 'interrupted'), approval('run', 9, 'executing')],
      [],
    );
    expect([first.id, first.open, first.reason]).toEqual([
      'cut',
      true,
      'Cut off: check whether it happened',
    ]);
    expect([second.id, second.open]).toEqual(['run', false]);
  });

  it('reads times as seconds', () => {
    const now = 1_000_000_000;
    expect(formatAgo(now / 1000 - 30, now)).toBe('now');
    expect(formatAgo(now / 1000 - 240, now)).toBe('4 min');
    expect(formatAgo(now / 1000 - 7200, now)).toBe('2 h');
    expect(formatAgo(now / 1000 + 90, now)).toBe('now');
  });

  it('puts the longest-waiting item first and finished items last', () => {
    const queue = buildQueue(
      [approval('a', 20), approval('done-old', 1, 'approved')],
      [handoff('h', 10), handoff('done-new', 30, 'resolved')],
    );
    expect(queue.map((item) => item.id)).toEqual(['h', 'a', 'done-new', 'done-old']);
    expect(queue.map((item) => item.open)).toEqual([true, true, false, false]);
    expect(queue[1]).toMatchObject({ detail: 'Amount 150 · Order 1042', title: 'Issue refund' });
  });
});

describe('outcomeOf', () => {
  it.each([
    ['completed', false, 'agent', 'Answered by the agent'],
    ['completed', true, 'person', 'Passed to a person'],
    ['escalated', true, 'person', 'Passed to a person'],
    ['needs_approval', true, 'person', 'Sent for approval'],
    ['failed', true, 'neutral', 'Failed'],
    ['in_review', false, 'neutral', 'In review'],
  ])('%s (handed off: %s) is %s: %s', (lastStatus, handedOff, actor, label) => {
    expect(outcomeOf({ handedOff, lastStatus })).toMatchObject({ actor, label });
  });
});

describe('filterFrom', () => {
  const from = (query: string) => filterFrom(new URLSearchParams(query));

  it('reads every filter from the address', () => {
    expect(from('q=+late+order+&agent=support&days=90&tag=vip&outcome=agent')).toEqual({
      agentId: 'support',
      days: 90,
      handedOff: false,
      q: 'late order',
      status: 'completed',
      tag: 'vip',
    });
  });

  it.each(['', 'days=0', 'days=9999', 'days=x', 'outcome=toString', 'outcome=nonsense'])(
    'falls back to every conversation of the last 30 days for "%s"',
    (query) => {
      expect(from(query)).toEqual({ days: 30 });
    },
  );
});
