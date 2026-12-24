import type { NorthCXChannel, NorthCXEmailSettings } from '@northcx/types';
import { describe, expect, it } from 'vitest';

import { channelStanding, draftOf, inputOf, needsPassword, shownChannels } from './utils';

const channel = (change: Partial<NorthCXChannel>): NorthCXChannel => ({
  address: null,
  agents: ['support'],
  configured: true,
  enabled: true,
  id: 'email',
  inbound: '',
  label: 'Email',
  lastReceivedAt: null,
  problem: null,
  source: 'app',
  ...change,
});

const SAVED: NorthCXEmailSettings = {
  address: 'support@shop.test',
  agent: 'support',
  enabled: true,
  fromName: 'Shop',
  imapHost: 'imap.shop.test',
  imapPort: 993,
  savedAt: 1,
  savedBy: 'Ana',
  smtpHost: 'smtp.shop.test',
  smtpPort: 587,
  username: 'support@shop.test',
};

describe('shownChannels', () => {
  it('shows what is on, and email even before it is set up', () => {
    const channels = [
      channel({ id: 'web' }),
      channel({ configured: false }),
      channel({ configured: false, id: 'sms' }),
      channel({ id: 'telegram' }),
    ];

    expect(shownChannels(channels).map(({ id }) => id)).toEqual(['web', 'email', 'telegram']);
  });
});

describe('channelStanding', () => {
  it('says who answers, or what is in the way', () => {
    expect(channelStanding(channel({}))).toBe('On · Support answers');
    expect(channelStanding(channel({ agents: [], id: 'web' }))).toBe('On');
    expect(channelStanding(channel({ problem: 'The password' }))).toBe('Needs attention');
    expect(channelStanding(channel({ enabled: false, problem: 'x' }))).toBe('Switched off');
    expect(channelStanding(channel({ configured: false, enabled: false }))).toBe('Not set up');
  });
});

describe('the email form', () => {
  it('sends the ports as numbers, and the password only when it was typed', () => {
    const { enabled: _, savedAt: __, savedBy: ___, ...form } = SAVED;

    expect(inputOf(draftOf(SAVED), SAVED)).toEqual(form);
    expect(inputOf({ ...draftOf(SAVED), password: 'new' }, SAVED)).toEqual({
      ...form,
      password: 'new',
    });
  });

  it('asks for the password again when it would go somewhere else', () => {
    const draft = draftOf(SAVED);

    expect(needsPassword({ ...draft, agent: 'returns', fromName: 'New' }, SAVED)).toBe(false);
    for (const change of [
      { imapHost: 'imap.other.test' },
      { smtpPort: '465' },
      { username: 'x' },
    ]) {
      expect(needsPassword({ ...draft, ...change }, SAVED)).toBe(true);
      expect(inputOf({ ...draft, ...change }, SAVED)).toBeUndefined();
    }
  });

  it('waits until everything is there', () => {
    expect(inputOf(draftOf(null, 'support'), null)).toBeUndefined();
    expect(inputOf({ ...draftOf(SAVED), imapPort: 'abc' }, SAVED)).toBeUndefined();
    expect(inputOf({ ...draftOf(SAVED), address: ' ' }, SAVED)).toBeUndefined();
    expect(inputOf({ ...draftOf(SAVED), fromName: '' }, SAVED)?.fromName).toBe('');
  });
});
