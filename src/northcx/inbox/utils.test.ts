import { describe, expect, it } from 'vitest';

import { checkOf, failureOf, interruptionOf } from './utils';

describe('approved actions', () => {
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
});
