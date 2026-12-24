import type { NorthCXChannel, NorthCXEmailSettings } from '@northcx/types';
import { describe, expect, it } from 'vitest';

import {
  amountOf,
  channelStanding,
  draftOf,
  formatMoney,
  inputOf,
  needsPassword,
  offerNote,
  phoneDraftOf,
  phoneInputOf,
  shopInputOf,
  shopStanding,
  shownChannels,
  systemStanding,
  usedBy,
} from './utils';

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
  it('shows what is on, and what can be set up here', () => {
    const channels = [
      channel({ id: 'web' }),
      channel({ configured: false }),
      channel({ configured: false, id: 'sms' }),
      channel({ id: 'telegram' }),
      channel({ configured: false, id: 'voice' }),
    ];

    expect(shownChannels(channels).map(({ id }) => id)).toEqual([
      'web',
      'email',
      'sms',
      'telegram',
    ]);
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

describe('the SMS and WhatsApp forms', () => {
  const saved = {
    account: 'AC1',
    agent: 'support',
    enabled: true,
    number: '+14155550100',
    publicAddress: 'https://hooks.example.com',
    savedAt: 1,
    savedBy: 'ana',
    verifyToken: null,
    webhook: 'https://hooks.example.com/channels/sms/twilio',
  };
  const shared = { account: 'AC1', agent: 'support', publicAddress: saved.publicAddress };

  it('keeps the saved secrets unless the account changes', () => {
    const draft = phoneDraftOf(saved);

    expect(phoneInputOf('sms', draft, saved)).toEqual({
      ...shared,
      id: 'sms',
      number: saved.number,
    });
    expect(phoneInputOf('sms', { ...draft, account: 'AC2' }, saved)).toBeUndefined();
    expect(phoneInputOf('sms', { ...draft, account: 'AC2', token: 't' }, saved)).toMatchObject({
      account: 'AC2',
      token: 't',
    });
  });

  it('waits for the app secret for WhatsApp, and for the number for SMS', () => {
    const draft = { ...phoneDraftOf(null), ...shared, token: 't' };

    expect(phoneInputOf('sms', draft, null)).toBeUndefined();
    expect(phoneInputOf('whatsapp', draft, null)).toBeUndefined();
    expect(phoneInputOf('whatsapp', { ...draft, appSecret: 's' }, null)).toEqual({
      ...shared,
      appSecret: 's',
      id: 'whatsapp',
      token: 't',
    });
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

describe('the shop', () => {
  const settings = {
    address: 'https://shop.test',
    canRefund: true,
    currency: 'EUR',
    enabled: true,
    kind: 'woocommerce',
    refundLimit: null,
    savedAt: 1,
    savedBy: 'Ana',
  };

  it('says in the list how it is doing', () => {
    expect(shopStanding()).toBe('');
    expect(shopStanding({ problem: null, settings: null })).toBe('Not connected');
    expect(shopStanding({ problem: 'x', settings: { ...settings, enabled: false } })).toBe(
      'Switched off',
    );
    expect(shopStanding({ problem: 'x', settings })).toBe('Needs attention');
    expect(shopStanding({ problem: null, settings })).toBe('On · shop.test');
    expect(usedBy(['support'])).toBe('Used by Support.');
    expect(usedBy([])).toBe('No live agent uses it yet.');
  });

  it('asks for the whole key, and again when the address changes', () => {
    const key = { key: ' ck_1 ', secret: 'cs_1' };
    const none = { key: '', secret: '' };
    expect(shopInputOf({ address: 'shop.test', ...key }, null)).toEqual({
      address: 'shop.test',
      key: 'ck_1',
      secret: 'cs_1',
    });
    expect(shopInputOf({ address: 'shop.test', ...none }, null)).toBeUndefined();
    expect(shopInputOf({ address: '', ...key }, null)).toBeUndefined();
    expect(shopInputOf({ address: 'HTTPS://Shop.test/', ...none }, settings)).toEqual({
      address: 'HTTPS://Shop.test/',
    });
    expect(shopInputOf({ address: 'other.test', ...none }, settings)).toBeUndefined();
    expect(shopInputOf({ address: 'shop.test', key: 'ck_1', secret: '' }, settings)).toBe(
      undefined,
    );
  });

  it('reads an amount as people type it', () => {
    expect(amountOf(' ')).toBeNull();
    expect(amountOf('20')).toBe(20);
    expect(amountOf('19,90')).toBe(19.9);
    for (const wrong of ['0', '-5', '1.005', '1,000.00', 'ten', '1e3'])
      expect(amountOf(wrong)).toBeUndefined();
    expect(formatMoney('25.00', 'EUR')).toBe('€25.00');
  });
});

it('says how another system is doing, and what ticking an action means', () => {
  const action = { agents: [], description: '', effect: 'read' as const, name: 'stock__find' };
  const system = { actions: [action], enabled: true, problem: null };
  expect(systemStanding(system)).toBe('On · 1 action');
  expect(systemStanding({ ...system, actions: [] })).toBe('Choose its actions');
  expect(systemStanding({ ...system, problem: 'x' })).toBe('Needs attention');
  expect(systemStanding({ ...system, enabled: false, problem: 'x' })).toBe('Switched off');
  expect(offerNote({ access: 'reads', changed: false })).toContain('without a person');
  expect(offerNote({ access: 'changes', changed: true })).toMatch(/stopped\. .*approves each use/);
});
