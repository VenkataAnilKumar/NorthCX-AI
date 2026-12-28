import type { NorthCXCosts, NorthCXModelPrice } from '@northcx/types';
import { describe, expect, it } from 'vitest';

import {
  daysOf,
  formatCost,
  limitReached,
  limitsOf,
  modelName,
  priceOf,
  purposeName,
  withoutPrice,
} from './utils';

const row = (day: string, tokens: number, cost: number) => ({
  agent: 'support',
  cost,
  day,
  tokens,
  use: null,
});

it('shows every day of the period, added up, also those without use', () => {
  const now = Date.UTC(2026, 11, 24, 9);
  const rows = [row('2026-12-22', 100, 0.1), row('2026-12-24', 5, 0), row('2026-12-22', 50, 0.2)];
  const days = daysOf({ days: 3, rows }, now);
  expect(days.map(({ tokens }) => tokens)).toEqual([150, 0, 5]);
  expect(days[0].cost).toBeCloseTo(0.3);
  expect(days[2].start).toBe(Date.UTC(2026, 11, 24) / 1000);
});

describe('limitReached', () => {
  const limits = (tokens: number | null, money: number | null) =>
    ({ dailyMoneyLimit: money, dailyTokenLimit: tokens, setInApp: true }) as const;
  it('says so once either limit is used up', () => {
    const today = { cost: 5, tokens: 1000 };
    expect(limitReached({ limits: limits(null, null), today })).toBe(false);
    expect(limitReached({ limits: limits(1001, 5.01), today })).toBe(false);
    expect(limitReached({ limits: limits(1000, null), today })).toBe(true);
    expect(limitReached({ limits: limits(null, 5), today })).toBe(true);
  });
});

it('names only the models in use whose price does not count', () => {
  const model = (name: string, change: Partial<NorthCXModelPrice>): NorthCXModelPrice => ({
    counts: false,
    inUse: true,
    model: name,
    price: null,
    source: null,
    ...change,
  });
  const models = [model('a:x', {}), model('a:y', { counts: true }), model('a:z', { inUse: false })];
  const prices: NorthCXCosts['prices'] = { currency: 'USD', models };
  expect(withoutPrice({ prices })).toEqual(['a:x']);
});

describe('limitsOf', () => {
  const draft = { currency: 'usd', money: '20,50', tokens: '1,000,000' };
  it('reads what people type', () => {
    expect(limitsOf(draft)).toEqual({
      currency: 'USD',
      dailyMoneyLimit: 20.5,
      dailyTokenLimit: 1_000_000,
    });
    expect(limitsOf({ ...draft, money: ' ', tokens: '' })).toEqual({
      currency: 'USD',
      dailyMoneyLimit: null,
      dailyTokenLimit: null,
    });
  });

  it('says what is wrong', () => {
    expect(limitsOf({ ...draft, money: '-1' })).toMatch(/amount/);
    expect(limitsOf({ ...draft, tokens: '999' })).toMatch(/1,000 or more/);
    expect(limitsOf({ ...draft, tokens: 'many' })).toMatch(/whole number/);
    expect(limitsOf({ ...draft, currency: '$' })).toMatch(/three letters/);
  });
});

it('reads a price, which can be zero or a small part of one', () => {
  expect([' ', '0', '0.075', '3,5', '15'].map(priceOf)).toEqual([null, 0, 0.075, 3.5, 15]);
  expect(['-1', '1.23456', 'free'].map(priceOf)).toEqual([undefined, undefined, undefined]);
});

it('writes amounts, models and uses in words', () => {
  expect(formatCost(0, 'USD')).toBe('$0.00');
  expect(formatCost(0.0042, 'USD')).toBe('under $0.01');
  expect(formatCost(1.5, 'EUR')).toBe('€1.50');
  expect(modelName('openrouter:meta/llama:free')).toBe('meta/llama:free (openrouter)');
  expect(modelName('own')).toBe('own');
  expect(purposeName('drafting')).toBe('Drafting agents, tests and automations');
  expect(purposeName('new use')).toBe('New use');
});
