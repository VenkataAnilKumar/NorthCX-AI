import { expect, it } from 'vitest';

import { axisTop, dayName, moneyTop } from './days';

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

it.each([
  [0, 1],
  [0.0042, 0.006],
  [0.55, 0.6],
  [1, 1],
  [19.2, 20],
  [950, 1000],
])('ends an axis for an amount of %d at %d', (largest, top) => {
  expect(moneyTop(largest)).toBe(top);
});

it('names a day as the agent server counts it, in UTC', () => {
  expect(dayName(Date.UTC(2026, 11, 24) / 1000)).toMatch(/24/);
});
