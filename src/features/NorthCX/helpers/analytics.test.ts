import { describe, expect, it } from 'vitest';

import { axisTop, changeOf, points, ranked, reasonLabel, seconds } from './analytics';

describe('changeOf', () => {
  it('says how far a figure moved, and whether that is good', () => {
    const rate = { better: 'higher', days: 30, format: points } as const;
    expect(changeOf(0.8, 0.7, rate)).toEqual({
      good: true,
      text: '10 points higher than the 30 days before',
    });
    expect(changeOf(0.69, 0.7, rate)).toEqual({
      good: false,
      text: '1 point lower than the 30 days before',
    });
    expect(changeOf(4, 9, { days: 7, words: ['more', 'fewer'] })).toEqual({
      text: '5 fewer than the 7 days before',
    });
  });

  it('does not report a difference too small to show', () => {
    const same = { text: 'The same as the 7 days before' };
    expect(changeOf(0.801, 0.8, { better: 'higher', days: 7, format: points })).toEqual(same);
    expect(changeOf(3, 3, { days: 7 })).toEqual(same);
  });

  it('compares with nothing when there was nothing', () => {
    expect(changeOf(0.8, null, { days: 7 })).toBeUndefined();
    expect(changeOf(null, 0.8, { days: 7 })).toBeUndefined();
  });
});

it.each([
  [0, 2],
  [2, 2],
  [3, 4],
  [5, 6],
  [9, 10],
  [11, 12],
  [130, 160],
  [45, 60],
  [100, 100],
  [950, 1000],
])('ends an axis for %i at %i', (largest, top) => {
  expect(axisTop(largest)).toBe(top);
});

it('writes times briefly', () => {
  expect([0, 0.04, 1.26, 12.6].map(seconds)).toEqual(['0.0 s', 'under 0.1 s', '1.3 s', '13 s']);
});

it('puts the largest count first', () => {
  expect(ranked({ lookup_order: 2, issue_refund: 5 })).toEqual([
    ['issue_refund', 5],
    ['lookup_order', 2],
  ]);
});

it('still names a reason it does not know', () => {
  expect(reasonLabel('customer_request')).toBe('The customer asked for a person');
  expect(reasonLabel('new_reason')).toBe('New reason');
});
