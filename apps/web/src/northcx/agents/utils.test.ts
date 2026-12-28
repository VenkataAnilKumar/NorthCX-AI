import type {
  NorthCXAction,
  NorthCXAgentSpec,
  NorthCXAgentTemplate,
  NorthCXReleaseRequest,
} from '@northcx/types';
import { describe, expect, it } from 'vitest';

import {
  actionsFor,
  actionsForTemplate,
  agentDraft,
  agentIdFrom,
  changesBetween,
  describeParameter,
  historyOf,
  isUnchanged,
  missingFor,
  releaseChecks,
  requestsOn,
  specOf,
  toggleAction,
} from './utils';

const action = (name: string, extra: Partial<NorthCXAction> = {}): NorthCXAction => ({
  approval: false,
  audience: 'customer',
  description: '',
  effect: 'read',
  name,
  ...extra,
});
const spec: NorthCXAgentSpec = {
  guardrails: [{ config: {}, name: 'no_card_numbers' }],
  id: 'support',
  instructions: 'Be brief.',
  max_steps: 8,
  tools: ['lookup_order'],
};

describe('editing an agent', () => {
  it('gives back the same definition when nothing changed', () => {
    expect(specOf(spec, agentDraft(spec))).toEqual(spec);
  });

  it('keeps what the form has no control for', () => {
    const next = specOf(spec, {
      ...agentDraft(spec),
      always: ['remember'],
      instructions: 'Hi',
      tools: ['remember'],
    });
    expect(next).toEqual({
      ...spec,
      approvals: { always: ['remember'] },
      instructions: 'Hi',
      tools: ['remember'],
    });
  });

  it('does not hold an action the agent no longer has', () => {
    const next = specOf(spec, { ...agentDraft(spec), always: ['remember'], tools: [] });
    expect(next).not.toHaveProperty('approvals');
  });

  it('lets a person send every reply, and takes that back without a trace', () => {
    const reviewed = specOf(spec, { ...agentDraft(spec), reviewed: true });
    expect(reviewed).toEqual({ ...spec, shadow: true });
    expect(agentDraft(reviewed).reviewed).toBe(true);
    expect(specOf(reviewed, { ...agentDraft(reviewed), reviewed: false })).toEqual(spec);

    expect(changesBetween(spec, reviewed)).toMatchObject({ other: [], reviewed: true });
    expect(changesBetween(reviewed, spec).reviewed).toBe(false);
    expect(isUnchanged(changesBetween(spec, reviewed))).toBe(false);
    expect(isUnchanged(changesBetween(spec, { ...spec, shadow: false }))).toBe(true);
  });

  it('starts an action that could run unsupervised with approval on', () => {
    const draft = agentDraft(spec);
    const write = action('remember', { effect: 'write' });
    const ruled = action('issue_refund', { approval: true, effect: 'write' });

    expect(toggleAction(draft, write, true)).toMatchObject({
      always: ['remember'],
      tools: ['lookup_order', 'remember'],
    });
    expect(toggleAction(draft, ruled, true).always).toEqual([]);
    expect(toggleAction(draft, action('search_knowledge'), true).always).toEqual([]);
    expect(toggleAction(toggleAction(draft, write, true), write, false)).toEqual(draft);
  });

  it('only offers actions meant for this kind of agent', () => {
    const catalog = [action('search_knowledge'), action('list_approvals', { audience: 'staff' })];
    const { missing, offered } = actionsFor(spec, catalog);
    expect(offered.map(({ name }) => name)).toEqual(['search_knowledge']);
    expect(missing).toEqual(['lookup_order']);
  });
});

describe('changes', () => {
  it('finds none between equal definitions', () => {
    expect(isUnchanged(changesBetween(spec, structuredClone(spec)))).toBe(true);
  });

  it('names every kind of change', () => {
    const before = { ...spec, approvals: { always: ['lookup_order'] } };
    const after = {
      ...spec,
      approvals: { always: ['remember'] },
      instructions: 'Be kind.',
      max_steps: 4,
      tools: ['lookup_order', 'remember'],
    };
    const { instructions, ...rest } = changesBetween(before, after);

    expect(rest).toEqual({
      added: ['remember'],
      held: ['remember'],
      loosened: ['lookup_order'],
      other: ['max_steps'],
      removed: [],
    });
    expect(instructions?.filter(({ added }) => added).map(({ value }) => value)).toEqual(['kind']);
  });
});

it('mentions staging only where the server insists on it', () => {
  const check = (key: string, status: 'fail' | 'info' | 'pass' | 'warn') => ({
    detail: '',
    key,
    status,
    title: key,
  });
  const keys = (staged: 'fail' | 'warn') =>
    releaseChecks({
      checks: [check('changes', 'info'), check('not_live', 'pass'), check('staged', staged)],
      ready: true,
    }).map(({ key }) => key);

  expect(keys('warn')).toEqual([]);
  expect(keys('fail')).toEqual(['staged']);
});

it.each([
  [
    "The test 'late-order' has not been run on this version yet. Run the tests, then try again.",
    'Some of them have not been run on this version.',
  ],
  [
    "The test 'late-order' failed in its latest run (1a2b3c4d). Open the run to see why.; A check in the test 'big-refund' was skipped in its latest run (1a2b3c4d), so it does not count.",
    'Did not pass: “Late order”, “Big refund”.',
  ],
  [
    '17 of 17 required scenarios passed on this exact version',
    '17 of 17 needed tests passed on this exact version',
  ],
  [
    '14 of 14 required scenarios passed on this exact version. Left out, because this version does not have the action they test: big-refund, late-order',
    '14 of 14 needed tests passed on this exact version. Left out, because this version does not have the action they test: “Big refund”, “Late order”.',
  ],
])('says briefly which tests are left: %s', (detail, expected) => {
  const [check] = releaseChecks({
    checks: [{ detail, key: 'scenarios', status: 'fail', title: '' }],
    ready: false,
  });
  expect(check.detail).toBe(expected);
});

it('leaves unanswered messages out of what was said', () => {
  const answer = (reply: string) => ({ reply, status: 'completed', toolsCalled: [] });
  expect(
    historyOf([
      { answer: answer('Hello'), message: 'Hi' },
      { answer: answer(''), message: 'Anyone?' },
    ]),
  ).toEqual([
    { role: 'user', text: 'Hi' },
    { role: 'assistant', text: 'Hello' },
  ]);
});

describe('requests for a second person', () => {
  const request = (over: Partial<NorthCXReleaseRequest>): NorthCXReleaseRequest => ({
    agent: 'support',
    createdAt: 1,
    decisionNote: null,
    environment: 'production',
    id: 'r1',
    mine: false,
    requestedBy: null,
    status: 'pending',
    version: 2,
    ...over,
  });

  it('shows what waits on this version only', () => {
    const { refused, waiting } = requestsOn(
      [request({ id: 'other', version: 3 }), request({ environment: 'staging' })],
      2,
    );
    expect(waiting.map(({ id }) => id)).toEqual(['r1']);
    expect(refused).toBeUndefined();
  });

  it('shows a refusal until someone asks again', () => {
    const no = request({ decisionNote: 'Wrong greeting', id: 'old', status: 'rejected' });
    expect(requestsOn([no], 2)).toEqual({ refused: no, waiting: [] });
    expect(requestsOn([request({ id: 'new' }), no], 2).refused).toBeUndefined();
  });

  it('has nothing to show when nobody asked', () => {
    expect(requestsOn([], 2)).toEqual({ refused: undefined, waiting: [] });
  });
});

it('does not call settings changed when only their order differs', () => {
  const before = { ...spec, input_guardrails: [{ config: { mask_pii: true }, name: 'pii' }] };
  // Read back, so that nothing sorts the keys here.
  const reordered = JSON.parse('[{"name":"pii","config":{"mask_pii":true}}]');

  const changes = changesBetween(before, { ...spec, input_guardrails: reordered });

  expect(changes.other).toEqual([]);
  expect(isUnchanged(changes)).toBe(true);
  expect(changesBetween(before, { ...spec, input_guardrails: [] }).other).toEqual([
    'input_guardrails',
  ]);
});

describe('starting from a template', () => {
  const orderTool = {
    default: 'lookup_order',
    description: 'The tool that looks up an order',
    name: 'order_tool',
    required: true,
  };
  const template: NorthCXAgentTemplate = {
    audience: 'customer',
    description: '',
    id: 'returns',
    parameters: [orderTool],
    requiresTools: ['lookup_order', 'search_knowledge'],
    title: 'Returns',
  };

  it('offers no action that would change something without a person', () => {
    const catalog = [
      action('find_order'),
      action('refund', { approval: true, effect: 'write' }),
      action('delete_order', { effect: 'write' }),
      action('list_handoffs', { audience: 'staff' }),
    ];
    expect(actionsForTemplate(template, catalog).map(({ name }) => name)).toEqual([
      'find_order',
      'refund',
    ]);
  });

  it('counts as missing only what nobody can choose another action for', () => {
    expect(missingFor(template, [action('find_order')])).toEqual(['search_knowledge']);
    expect(missingFor(template, [action('search_knowledge')])).toEqual([]);
  });

  it('asks in the words the app uses', () => {
    expect(describeParameter(orderTool)).toBe('The action that looks up an order');
    expect(describeParameter({ ...orderTool, description: '' })).toBe('Order tool');
  });

  it.each([
    ['Returns and refunds', 'returns-and-refunds'],
    ['24/7 Help', 'help'],
    ['A', undefined],
    ['退款', undefined],
    [
      'Returns and refunds for everyone in Europe and Asia',
      'returns-and-refunds-for-everyone-in-euro',
    ],
  ])('makes an id the server takes from “%s”', (name, id) => {
    expect(agentIdFrom(name)).toBe(id);
  });
});
