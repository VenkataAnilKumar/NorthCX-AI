import { describe, expect, it } from 'vitest';

import {
  amountOf,
  formatAgo,
  formatMoney,
  formatRate,
  formatValue,
  humanize,
  idFrom,
  seconds,
} from './format';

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

  it('reads times as seconds', () => {
    const now = 1_000_000_000;
    expect(formatAgo(now / 1000 - 30, now)).toBe('now');
    expect(formatAgo(now / 1000 - 240, now)).toBe('4 min');
    expect(formatAgo(now / 1000 - 7200, now)).toBe('2 h');
    expect(formatAgo(now / 1000 + 90, now)).toBe('now');
  });
});

describe('idFrom', () => {
  it.each([
    ['Help centre', 'help-centre'],
    ['  Café & Größe!  ', 'cafe-gro-e'],
    ['Returns (2026)', 'returns-2026'],
    ['ヘルプ', 'fallback'],
    ['---', 'fallback'],
  ])('%j → %s', (name, id) => {
    expect(idFrom(name, 'fallback')).toBe(id);
  });

  it('stays short, and does not end in a hyphen where it is cut', () => {
    expect(idFrom(`${'a'.repeat(59)} policy`, 'fallback')).toBe('a'.repeat(59));
  });
});

it('writes times briefly', () => {
  expect([0, 0.04, 1.26, 12.6].map(seconds)).toEqual(['0.0 s', 'under 0.1 s', '1.3 s', '13 s']);
});

it('reads an amount as people type it', () => {
  expect(amountOf(' ')).toBeNull();
  expect(amountOf('20')).toBe(20);
  expect(amountOf('19,90')).toBe(19.9);
  for (const wrong of ['0', '-5', '1.005', '1,000.00', 'ten', '1e3'])
    expect(amountOf(wrong)).toBeUndefined();
  expect(formatMoney('25.00', 'EUR')).toBe('€25.00');
});
