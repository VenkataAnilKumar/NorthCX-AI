import { execFileSync } from 'node:child_process';

import { describe, expect, it } from 'vitest';

import {
  actionName,
  ACTIONS,
  describeEntry,
  detailName,
  detailText,
  outcomeName,
  readable,
  whoDid,
  words,
} from './utils';

describe('ACTIONS', () => {
  it('names only actions the agent server writes', () => {
    const written = execFileSync(
      'grep',
      ['-rhoE', '--include=*.py', '"[a-z_]+(\\.[a-z_]+)+"', 'apps/agent-server/northcx'],
      { encoding: 'utf8', maxBuffer: 10_000_000 },
    );
    const known = new Set([
      ...written.replaceAll('"', '').split('\n'),
      // Made from a variable there: how the automation was started.
      'automation.manual',
      'automation.webhook',
      // And what a person did with a draft reply.
      'shadow.edit',
      'shadow.reject',
      'shadow.send',
    ]);

    expect(Object.keys(ACTIONS).filter((action) => !known.has(action))).toEqual([]);
  });

  it('still shows an action it has no words for', () => {
    expect(actionName('sso.login')).toBe('Sso login');
  });
});

describe('describeEntry', () => {
  it('tells an approval from a refusal', () => {
    const entry = (approved: boolean) =>
      describeEntry({ action: 'approval.decide', detail: { approved } });

    expect(entry(true)).toBe('Approved an action');
    expect(entry(false)).toBe('Did not approve an action');
  });
});

describe('who and how', () => {
  it('names people as they are, and the server’s own names in words', () => {
    expect(whoDid('Ana Ruiz')).toBe('Ana Ruiz');
    expect(whoDid('sso: ana@shop.test')).toBe('ana@shop.test');
    expect(whoDid('cli')).toBe('Someone at the server’s command line');
    expect(whoDid('unknown')).toBe('Someone without a working key');
  });

  it('puts outcomes in words', () => {
    expect(outcomeName('denied')).toBe('Refused');
    expect(outcomeName('not_qualified')).toBe('Not qualified');
  });
});

describe('details', () => {
  it('reads as text, however deep', () => {
    expect(readable(null)).toBe('None');
    expect(readable([])).toBe('None');
    expect(readable(true)).toBe('Yes');
    expect(readable(0)).toBe('0');
    expect(readable(['a', 'b'])).toBe('a, b');
    expect(readable({ runIds: ['r1'], satisfied: true })).toBe('run ids r1, satisfied Yes');
  });

  it('shows a time as a time and a count as a count', () => {
    expect(readable(1_800_000_000)).toContain('2027');
    expect(readable(20_000)).toBe('20000');
  });

  it('leaves out what a deletion did not find', () => {
    const removed = { calls: 0, customerNotes: 1, messages: 8 };
    expect(detailText('privacy.erase.customer', 'removed', removed)).toBe(
      'customer notes 1, messages 8',
    );
    expect(detailText('privacy.erase.session', 'removed', { calls: 0 })).toBe('None');
    // Other entries use the same name for a number or a list.
    expect(detailText('workspace.memory.erase', 'removed', 0)).toBe('0');
    expect(detailText('connection.check', 'removed', ['find_order'])).toBe('find_order');
  });

  it('says whether there was a note, not what it said', () => {
    expect(detailName('note', true)).toBe('Wrote a note');
    expect(detailName('note', false)).toBe('Wrote a note');
    expect(detailName('follow_up', 'none')).toBe('Follow up');
  });

  it('splits names written together', () => {
    expect(words('requestedBy')).toBe('Requested by');
    expect(words('was_required')).toBe('Was required');
  });
});
