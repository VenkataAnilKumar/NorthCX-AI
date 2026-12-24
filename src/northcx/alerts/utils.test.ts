import type { NorthCXAlertRule } from '@northcx/types';
import { describe, expect, it } from 'vitest';

import {
  addressesOf,
  countOfAnswers,
  periodsFor,
  shownThreshold,
  thresholdOf,
  toldOf,
  whenOf,
} from './utils';

const rule = (change: Partial<NorthCXAlertRule> = {}): NorthCXAlertRule => ({
  above: true,
  cooldownMinutes: 60,
  metric: 'error_rate',
  minSamples: 20,
  name: 'error-rate-high',
  on: true,
  severity: 'critical',
  threshold: 0.1,
  title: 'Answers are failing',
  windowMinutes: 15,
  ...change,
});
const slow = rule({ metric: 'p95_latency_seconds', threshold: 30 });
const nearly = rule({ metric: 'daily_limit_used', threshold: 0.8 });

it('says in words when an alert is raised', () => {
  expect(whenOf(rule())).toBe(
    'more than 10% of answers fail in the last 15 minutes, counting at least 20',
  );
  expect(whenOf(rule({ above: false, windowMinutes: 90 }))).toMatch(
    /less than 10% .* the last 90 minutes/,
  );
  expect(whenOf(slow)).toMatch(/takes more than 30 seconds/);
  expect(whenOf(nearly)).toBe('80% of the limit is used');
  expect(whenOf({ ...nearly, threshold: 1 })).toBe('the limit is used up');
});

it.each([
  'error_rate',
  'escalation_rate',
  'fallback_model_rate',
  'guardrail_block_rate',
  'tool_error_rate',
])('has words for %s', (metric) => {
  expect(whenOf(rule({ metric }))).toMatch(/more than 10%/);
});

describe('thresholdOf', () => {
  it('reads a percentage or seconds, and shows them back the same way', () => {
    expect(thresholdOf(rule(), '12,5 %')).toBe(0.125);
    expect(shownThreshold(rule({ threshold: 0.125 }))).toBe('12.5');
    expect(shownThreshold(rule({ threshold: 0.07 }))).toBe('7');
    expect(thresholdOf(slow, '45')).toBe(45);
    expect(shownThreshold(slow)).toBe('30');
  });

  it('says what to write instead', () => {
    for (const text of ['', '0', '101', 'ten'])
      expect(thresholdOf(rule(), text)).toMatch(/up to 100/);
    expect(thresholdOf(nearly, '100')).toMatch(/up to 99/);
    expect(thresholdOf(slow, '0.5')).toMatch(/seconds/);
  });
});

it('reads how many answers have to be counted', () => {
  expect(['3', '1,000', '0', '-2', ''].map(countOfAnswers)).toEqual([
    3,
    1000,
    undefined,
    undefined,
    undefined,
  ]);
});

it('keeps a period from the settings file among the choices', () => {
  expect(periodsFor(60)).toEqual([15, 60, 240, 1440]);
  expect(periodsFor(90)).toEqual([15, 60, 90, 240, 1440]);
});

it('takes addresses on lines or with commas', () => {
  expect(addressesOf(' ana@shop.example,ben@shop.example\n\ncy@shop.example ')).toHaveLength(3);
  expect(addressesOf(' \n')).toEqual([]);
});

it('says whether anyone was told outside the app', () => {
  const way = (status: 'failed' | 'not_configured' | 'retrying' | 'sent') => ({
    attempts: 1,
    status,
  });
  expect(toldOf({ delivery: way('not_configured'), email: null })).toBe('Only shown here');
  expect(toldOf({ delivery: way('failed'), email: way('sent') })).toBe(
    'Email sent, Webhook failed',
  );
  expect(toldOf({ email: way('retrying') })).toBe('Email on its way');
});
