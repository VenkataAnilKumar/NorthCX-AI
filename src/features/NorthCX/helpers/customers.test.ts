import { describe, expect, it } from 'vitest';

import {
  conversationMeta,
  customerName,
  customerPath,
  erasedText,
  isOrderNumber,
  ratingText,
  timelineLimit,
} from './customers';

describe('isOrderNumber', () => {
  it.each(['1042', '#1042', 'A-10/42', 'ORD_2026.12'])('takes %s', (text) => {
    expect(isOrderNumber(text)).toBe(true);
  });

  // The rule NorthCX itself applies: at least three characters, and no spaces or personal data.
  it.each(['', '42', '10 42', '1042-', 'ana@shop.test', 'x'.repeat(41)])('refuses %j', (text) => {
    expect(isOrderNumber(text)).toBe(false);
  });
});

describe('erasedText', () => {
  it('says what went, and when there was nothing left', () => {
    expect(erasedText({ removed: { facts: 0, messages: 4 }, sessions: 1 })).toBe(
      'Their data is deleted, with 1 conversation.',
    );
    // Only a note or something remembered: still a deletion.
    expect(erasedText({ removed: { facts: 1, messages: 0 }, sessions: 0 })).toBe(
      'Their data is deleted, with 0 conversations.',
    );
    expect(erasedText({ removed: { facts: 0, messages: 0 }, sessions: 0 })).toBe(
      'NorthCX held nothing about this customer any more.',
    );
  });
});

describe('customerName', () => {
  it('uses the reference, unless it holds personal data', () => {
    const ref = 'cust_293e908238b6ff50';
    expect(customerName({ id: 'C-2001', idMasked: false, ref })).toBe('C-2001');
    expect(customerName({ id: '****@shop.test', idMasked: true, ref })).toBe('Customer 293e90');
  });
});

describe('customerPath', () => {
  it('names the conversation, with nothing in it that could change the address', () => {
    expect(customerPath('chat/1&x=2')).toBe('/customers?conversation=chat%2F1%26x%3D2');
  });
});

describe('conversationMeta', () => {
  it('leaves out what nobody gave', () => {
    expect(conversationMeta({ channel: null, rating: null, review: null, turns: 1 })).toBe(
      'Chat · 1 message',
    );
    expect(conversationMeta({ channel: 'email', rating: 4, review: 'needs_work', turns: 3 })).toBe(
      'Email · 3 messages · Rated 4 out of 5 · Reviewed: needs work',
    );
  });
});

describe('ratingText', () => {
  it('says how many ratings an average rests on', () => {
    expect(ratingText({ average: 4.5, handedOff: 0, rated: 2 })).toBe(
      '4.5 out of 5, from 2 conversations',
    );
    expect(ratingText({ average: null, handedOff: 0, rated: 0 })).toBe('No ratings yet');
  });
});

describe('timelineLimit', () => {
  it('speaks up only when conversations are left out', () => {
    expect(timelineLimit({ sessions: 2, timeline: [], windowDays: 180 })).toBe(
      'Shows 0 of 2 conversations: the newest from the last 180 days.',
    );
    expect(timelineLimit({ sessions: 0, timeline: [], windowDays: 180 })).toBeUndefined();
  });
});
