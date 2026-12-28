import type { NorthCXApproval, NorthCXDraft, NorthCXHandoff } from '@northcx/types';
import { describe, expect, it } from 'vitest';

import { buildQueue } from './queue';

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

const draft = (id: string, createdAt: number, state = 'pending') =>
  ({ createdAt, customerMessage: 'Where is my order?', id, state }) as NorthCXDraft;

describe('buildQueue', () => {
  it('lists a reply that waits with what the customer wrote, and one that was sent as finished', () => {
    const queue = buildQueue(
      [approval('a', 20)],
      [],
      [
        draft('sent', 5, 'sent'),
        draft('waits', 10),
        { ...draft('long', 30), customerMessage: 'x'.repeat(500) },
      ],
    );
    expect(queue.map(({ id, open, title }) => [id, open, title])).toEqual([
      ['waits', true, 'Reply to check'],
      ['a', true, 'Issue refund'],
      ['long', true, 'Reply to check'],
      ['sent', false, 'Reply sent'],
    ]);
    expect(queue[0].detail).toBe('Where is my order?');
    expect(queue[2].detail).toHaveLength(121);
  });

  it('keeps an action that was cut off in the queue until someone has checked it', () => {
    const [first, second] = buildQueue(
      [approval('cut', 5, 'interrupted'), approval('run', 9, 'executing')],
      [],
      [],
    );
    expect([first.id, first.open, first.reason]).toEqual([
      'cut',
      true,
      'Cut off: check whether it happened',
    ]);
    expect([second.id, second.open]).toEqual(['run', false]);
  });

  it('puts the longest-waiting item first and finished items last', () => {
    const queue = buildQueue(
      [approval('a', 20), approval('done-old', 1, 'approved')],
      [handoff('h', 10), handoff('done-new', 30, 'resolved')],
      [],
    );
    expect(queue.map((item) => item.id)).toEqual(['h', 'a', 'done-new', 'done-old']);
    expect(queue.map((item) => item.open)).toEqual([true, true, false, false]);
    expect(queue[1]).toMatchObject({ detail: 'Amount 150 · Order 1042', title: 'Issue refund' });
  });
});
