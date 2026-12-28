import type {
  NorthCXAutomation,
  NorthCXAutomationCatalog,
  NorthCXAutomationDefinition,
  NorthCXAutomationRun,
  NorthCXAutomationStep,
  NorthCXAutomationTrigger,
} from '@northcx/types';

import { agentName, countOf, humanize, seconds } from '@/northcx/shared/format';
import { testTitle } from '@/northcx/shared/testing';

/** NorthCX calls an automation a routine, also in its error messages. */
export const inOurWords = (message: string) =>
  message
    .replaceAll(/\b([Aa]) routine/g, '$1n automation')
    .replaceAll('Routine', 'Automation')
    .replaceAll('routine', 'automation');

export const REPORTS: Record<string, string> = {
  performance: 'How fast your team handled what came in',
  quality: 'How well agents scored',
};

const reportName = (id: string) => REPORTS[id] ?? humanize(id);

const EVENTS: Record<string, string> = {
  'alert.fired': 'NorthCX raises an alert',
  'approval.decided': 'someone decides on an approval',
  'approval.expired': 'an approval runs out of time',
  'approval.requested': 'an agent asks for approval',
  'conversation.abuse': 'a customer is abusive',
  'conversation.rated': 'a customer rates a conversation',
  'handoff.created': 'a conversation is passed to a person',
  'handoff.resolved': 'someone finishes a hand-off',
  'key.created': 'an access key is made',
  'key.revoked': 'an access key is taken away',
  'knowledge.changed': 'Knowledge changes',
  'privacy.erased': 'a customer’s data is erased',
  'release.published': 'an agent version goes live',
  'release.rolled_back': 'an agent goes back to an earlier version',
  'rollout.changed': 'a gradual release changes',
  'version.created': 'an agent version is saved',
};

export const eventName = (id = '') => EVENTS[id] ?? humanize(id.replaceAll('.', ' '));

export const INTERVALS = [
  { label: 'Every hour', value: '1' },
  { label: 'Every day', value: '24' },
  { label: 'Every week', value: '168' },
  { label: 'Every 30 days', value: '720' },
];

export const intervalName = (hours = 0) =>
  INTERVALS.find(({ value }) => value === String(hours))?.label ??
  `Every ${countOf(hours, 'hour')}`;

export const describeTrigger = ({ event, everyHours, type }: NorthCXAutomationTrigger) =>
  ({
    event: `When ${eventName(event)}`,
    manual: 'When someone starts it',
    schedule: intervalName(everyHours),
    webhook: 'When another system calls it',
  })[type];

export const hookPath = (id: string) => `/v1/automations/${id}/hook`;

/** A call as the other system has to make it, to run by hand. */
export const tryCommand = (id: string) => `SERVER=https://hooks.example.com
KEY='the access key'
SECRET='the signing secret'
BODY='{"order":"1042"}'
SIGNATURE=$(printf %s "$BODY" | openssl dgst -sha256 -hmac "$SECRET" | sed 's/.* //')
curl "$SERVER${hookPath(id)}" \\
  -H "Authorization: Bearer $KEY" \\
  -H "X-Northcx-Signature: sha256=$SIGNATURE" \\
  --data-raw "$BODY"`;

/** A test step reports how many tests failed; this goes on only if any did. */
const TESTS_FAILED = 'previous.failed > 0';

export const GATE = {
  else: 'stop',
  kind: 'branch',
  // oxlint-disable-next-line unicorn/no-thenable -- the name NorthCX gives it
  then: 'continue',
  when: TESTS_FAILED,
};

const isGate = (step: NorthCXAutomationStep) =>
  Object.entries(GATE).every(([name, value]) => step[name] === value);

const branchAction = (action: unknown) =>
  action === 'stop'
    ? 'stops'
    : action === 'continue'
      ? 'goes on'
      : `skips ${countOf(Number((action as { skip?: number })?.skip), 'step')}`;

const approverName = (approver: unknown) => {
  const { group, role } = (approver ?? {}) as { group?: string; role?: string };
  if (role) return `someone with the ${humanize(role).toLowerCase()} role`;
  return group ? `someone in the ${group} team` : 'someone else';
};

/** What a step does, in one line, and the text that goes with it. */
export const describeStep = (
  step: NorthCXAutomationStep,
): { actor?: 'agent' | 'person'; detail?: string; title: string } => {
  const text = (name: string) => String(step[name] ?? '');
  switch (step.kind) {
    case 'alert': {
      return {
        detail: text('text'),
        title: step.severity === 'critical' ? 'Raise a critical alert' : 'Raise a warning',
      };
    }
    case 'assistant': {
      return {
        actor: 'agent',
        detail: text('prompt'),
        title: `Ask the assistant ${humanize(text('assistant'))}`,
      };
    }
    case 'branch': {
      return isGate(step)
        ? { title: 'Go on only if a test failed' }
        : {
            detail: text('when'),
            title: `Look at the result: if this is so, it ${branchAction(step.then)}, else it ${branchAction(step.else)}`,
          };
    }
    case 'criteria': {
      return {
        actor: 'agent',
        detail: ((step.criteria as string[]) ?? []).join('\n'),
        title: `Have an AI judge up to ${countOf(Number(step.sample ?? 10), 'conversation')} of the ${agentName(text('agent'))}, from the last ${countOf(Number(step.days ?? 7), 'day')}`,
      };
    }
    case 'foreach': {
      const inner = (step.do ?? {}) as Partial<NorthCXAutomationStep>;
      return {
        title: `For each item, ${inner.kind === 'tool' ? `use “${humanize(String(inner.tool))}”` : `ask the assistant ${humanize(String(inner.assistant))}`}`,
      };
    }
    case 'notify': {
      return { title: `Send the result to “${text('to')}”` };
    }
    case 'output': {
      return { title: `Keep the result in the NorthCX Workspace as “${text('title')}”` };
    }
    case 'person': {
      return {
        actor: 'person',
        detail: text('ask'),
        title: `Wait until ${approverName(step.approver)} agrees, up to ${countOf(Number(step.maxWaitHours ?? 24), 'hour')}`,
      };
    }
    case 'report': {
      return {
        title: `Get the report “${reportName(text('report'))}” for the last ${countOf(Number(step.days ?? 7), 'day')}`,
      };
    }
    case 'simulate': {
      return {
        title: `Run the tests of the ${agentName(text('agent'))} with ${step.mode === 'live' ? 'your AI model' : 'recorded replies'}`,
      };
    }
    case 'tag': {
      return { title: `Label the conversation “auto-${text('tag')}”` };
    }
    case 'tool': {
      return { title: `Use “${humanize(text('tool'))}”` };
    }
    default: {
      return { title: humanize(step.kind) };
    }
  }
};

type Standing = { actor: 'agent' | 'neutral' | 'person'; label: string };

/** Where the newest version stands. `version` 1 has none before it that could still be running. */
export const standingOf = ({
  paused,
  status,
  version,
}: Pick<NorthCXAutomation, 'paused' | 'status' | 'version'>): Standing => {
  if (status === 'proposed') return { actor: 'person', label: 'Waiting for approval' };
  if (status === 'published')
    return paused ? { actor: 'neutral', label: 'Paused' } : { actor: 'agent', label: 'On' };
  if (status === 'rejected') return { actor: 'neutral', label: 'Not approved' };
  if (status === 'retired') return { actor: 'neutral', label: 'Turned off' };
  return {
    actor: 'neutral',
    label: version > 1 ? 'Draft of a change' : 'Draft',
  };
};

export const RUN_STATUS: Record<NorthCXAutomationRun['status'], { good?: boolean; label: string }> =
  {
    failed: { good: false, label: 'Failed' },
    rejected: { good: false, label: 'Someone said no' },
    running: { label: 'Running' },
    stopped: { good: false, label: 'Stopped early' },
    succeeded: { good: true, label: 'Finished' },
    timed_out: { good: false, label: 'Ran out of time' },
    waiting: { label: 'Waiting for an answer' },
  };

export const startedBy = ({ by, trigger }: Pick<NorthCXAutomationRun, 'by' | 'trigger'>) =>
  ({
    event: 'Started by an event',
    manual: `Started by ${by}`,
    schedule: 'On schedule',
    webhook: `Called by ${by}`,
  })[trigger];

const NAMES: Record<string, string> = {
  afterHours: 'Arrived outside working hours',
  approvalTime: 'Time to decide an approval',
  approvalsDecided: 'Approvals decided',
  averageScore: 'Average score',
  days: 'Days',
  failed: 'Tests that failed',
  failedNames: 'Which failed',
  handlers: 'People who handled something',
  handoffTime: 'Time to finish a hand-off',
  handoffsResolved: 'Hand-offs finished',
  medianSeconds: 'usual',
  oldestOpenSeconds: 'Oldest one open now',
  openNow: 'Open now',
  p90Seconds: 'slowest 1 in 10',
  passMark: 'Pass mark',
  passRate: 'Passed',
  scored: 'Conversations scored',
  total: 'Tests run',
};

/** Only useful to a program, or said elsewhere. */
const LEFT_OUT = new Set(['counts', 'mode', 'report', 'runId', 'version']);

const nameOf = (key: string) =>
  NAMES[key] ?? humanize(key.replaceAll(/([a-z])([A-Z])/g, '$1 $2').toLowerCase());

const duration = (value: number) =>
  value < 90
    ? seconds(value)
    : value < 5400
      ? countOf(Math.round(value / 60), 'minute')
      : countOf(Math.round(value / 3600), 'hour');

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const valueOf = (key: string, value: unknown): string => {
  if (value === null || value === '') return 'No data';
  if (typeof value === 'number' && /seconds$/i.test(key)) return duration(value);
  if (Array.isArray(value))
    return value
      .map((item) =>
        key === 'failedNames'
          ? testTitle({ name: String(item) })
          : typeof item === 'object'
            ? JSON.stringify(item)
            : String(item),
      )
      .join(', ');
  return String(value);
};

const flatten = (value: Record<string, unknown>, before = ''): { name: string; value: string }[] =>
  Object.entries(value).flatMap(([key, item]) => {
    if (LEFT_OUT.has(key) || (Array.isArray(item) && item.length === 0)) return [];
    const name = before ? `${before}, ${nameOf(key).toLowerCase()}` : nameOf(key);
    if (isObject(item) && 'numerator' in item)
      return [
        {
          name,
          value:
            item.value === null
              ? 'No data'
              : `${Math.round(Number(item.value) * 100)}%, ${item.numerator} of ${item.denominator}`,
        },
      ];
    // The team is the only part of its report, so its name says nothing.
    if (isObject(item)) return flatten(item, key === 'team' ? before : name);
    return [{ name, value: valueOf(key, item) }];
  });

export interface Judged {
  failed: number;
  passed: number;
  text: string;
  unusable: number;
}

/** Steps hand on text, which is JSON unless an assistant wrote it. */
export const readResult = (
  output: string,
): { facts?: { name: string; value: string }[]; judged?: Judged[]; text?: string } => {
  let value: unknown;
  try {
    value = JSON.parse(output);
  } catch {
    return { text: output };
  }
  if (!isObject(value)) return { text: output };
  if (Array.isArray(value.criteria)) {
    const { conversations, criteria } = value;
    return {
      facts: [{ name: 'Conversations judged', value: String(conversations) }],
      judged: criteria as Judged[],
    };
  }
  return { facts: flatten(value) };
};

/** Steps that make a result worth reading. The others pass on the one before. */
const MAKES_RESULT = new Set(['assistant', 'criteria', 'foreach', 'report', 'simulate', 'tool']);

export const hasResult = ({ kind, output }: NorthCXAutomationRun['steps'][number]) =>
  !!output && MAKES_RESULT.has(kind);

// The form

export type StepKind =
  | 'alert'
  | 'assistant'
  | 'criteria'
  | 'gate'
  | 'notify'
  | 'other'
  | 'person'
  | 'report'
  | 'simulate'
  | 'tag';

export const STEP_KINDS: Record<Exclude<StepKind, 'other'>, string> = {
  report: 'Get a report',
  simulate: 'Run an agent’s tests',
  gate: 'Go on only if a test failed',
  criteria: 'Have an AI judge conversations',
  assistant: 'Ask an assistant',
  alert: 'Raise an alert',
  person: 'Wait until a person agrees',
  notify: 'Send the result',
  tag: 'Label the conversation',
};

/** A step of an older version, whose settings are not at hand. */
export const kindName = (kind: string) =>
  kind === 'branch'
    ? 'Look at the result'
    : Object.hasOwn(STEP_KINDS, kind)
      ? STEP_KINDS[kind as keyof typeof STEP_KINDS]
      : humanize(kind);

/** The settings of every kind side by side, so changing the kind loses nothing. */
export interface StepDraft {
  agent: string;
  ask: string;
  assistant: string;
  criteria: string;
  days: string;
  hours: string;
  key: string;
  kind: StepKind;
  mode: string;
  original?: NorthCXAutomationStep;
  prompt: string;
  report: string;
  sample: string;
  severity: string;
  tag: string;
  text: string;
  to: string;
}

const kindOf = (step: NorthCXAutomationStep): StepKind =>
  isGate(step)
    ? 'gate'
    : step.kind !== 'gate' && Object.hasOwn(STEP_KINDS, step.kind)
      ? (step.kind as StepKind)
      : 'other';

export const stepDraft = (key: string, step: Partial<NorthCXAutomationStep> = {}): StepDraft => {
  const text = (name: string, otherwise = '') => String(step[name] ?? otherwise);
  return {
    agent: text('agent'),
    ask: text('ask'),
    assistant: text('assistant'),
    criteria: ((step.criteria as string[]) ?? []).join('\n'),
    days: text('days', '7'),
    hours: text('maxWaitHours', '24'),
    key,
    kind: step.kind ? kindOf(step as NorthCXAutomationStep) : 'report',
    mode: text('mode', 'scripted'),
    original: step.id ? (step as NorthCXAutomationStep) : undefined,
    prompt: text('prompt'),
    report: text('report'),
    sample: text('sample', '10'),
    severity: text('severity', 'warning'),
    tag: text('tag'),
    text: text('text'),
    to: text('to'),
  };
};

const linesOf = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

/** The kinds this server can carry out. Labelling needs a conversation, which an event or another system can name. */
export const kindsFor = (
  { agents, assistants, destinations, reports }: NorthCXAutomationCatalog,
  trigger: NorthCXAutomationTrigger['type'],
) =>
  (Object.keys(STEP_KINDS) as (keyof typeof STEP_KINDS)[]).filter(
    (kind) =>
      ({
        assistant: assistants.length > 0,
        criteria: agents.length > 0,
        gate: agents.length > 0,
        notify: destinations.length > 0,
        report: reports.length > 0,
        simulate: agents.length > 0,
        tag: trigger === 'event' || trigger === 'webhook',
      })[kind as string] ?? true,
  );

/** Fills in the first of whatever a step has to name and does not yet. */
export const withDefaults = (step: StepDraft, catalog: NorthCXAutomationCatalog): StepDraft => ({
  ...step,
  agent: step.agent || (catalog.agents[0] ?? ''),
  assistant: step.assistant || (catalog.assistants[0] ?? ''),
  report: step.report || (catalog.reports[0] ?? ''),
  to: step.to || (catalog.destinations[0] ?? ''),
});

const between = (text: string, low: number, high: number) =>
  /^\d+$/.test(text) && Number(text) >= low && Number(text) <= high;

/** What is wrong with a step, before NorthCX is asked. */
export const stepProblem = (steps: StepDraft[], index: number): string | undefined => {
  const step = steps[index];
  const length = (text: string) => text.trim().length;
  switch (step.kind) {
    case 'alert': {
      if (step.text.includes('{{')) return 'The alert text cannot use a result.';
      return length(step.text) < 5
        ? 'Write what the alert says, in at least 5 letters.'
        : undefined;
    }
    case 'assistant': {
      return length(step.prompt) < 5 ? 'Write what the assistant should do.' : undefined;
    }
    case 'criteria': {
      const criteria = linesOf(step.criteria);
      if (criteria.length === 0 || criteria.length > 5) return 'Write 1 to 5 sentences.';
      if (criteria.some((line) => line.length < 10 || line.length > 200))
        return 'Each sentence needs 10 to 200 letters.';
      if (!between(step.sample, 1, 20)) return 'Judge 1 to 20 conversations.';
      return between(step.days, 1, 30) ? undefined : 'Look back 1 to 30 days.';
    }
    case 'gate': {
      return steps[index - 1]?.kind === 'simulate'
        ? undefined
        : 'Put this right after “Run an agent’s tests”.';
    }
    case 'notify': {
      return steps.slice(0, index).some(({ kind }) => kind === 'person')
        ? undefined
        : 'This sends something out of NorthCX, so “Wait until a person agrees” has to come before it.';
    }
    case 'person': {
      if (length(step.ask) < 5) return 'Write what the person is asked.';
      return between(step.hours, 1, 72) ? undefined : 'Wait 1 to 72 hours.';
    }
    case 'report': {
      return between(step.days, 1, 90) ? undefined : 'Look back 1 to 90 days.';
    }
    case 'tag': {
      return /^[\da-z][\da-z_-]{0,31}$/.test(step.tag)
        ? undefined
        : 'Use small letters, digits, - and _ only, without spaces.';
    }
    default: {
      return undefined;
    }
  }
};

const settingsOf = (step: StepDraft): Omit<NorthCXAutomationStep, 'id'> => {
  const { agent, assistant, mode, report, severity, tag, to } = step;
  switch (step.kind) {
    case 'alert': {
      return { kind: 'alert', severity, text: step.text.trim() };
    }
    case 'assistant': {
      return { assistant, kind: 'assistant', prompt: step.prompt.trim() };
    }
    case 'criteria': {
      return {
        agent,
        criteria: linesOf(step.criteria),
        days: Number(step.days),
        kind: 'criteria',
        sample: Number(step.sample),
      };
    }
    case 'gate': {
      return GATE;
    }
    case 'notify': {
      return { kind: 'notify', to };
    }
    case 'person': {
      return {
        // Who may answer is not in the form, so what was set stays.
        ...(step.original?.kind === 'person' &&
          !!step.original.approver && { approver: step.original.approver }),
        ask: step.ask.trim(),
        kind: 'person',
        maxWaitHours: Number(step.hours),
      };
    }
    case 'report': {
      return { days: Number(step.days), kind: 'report', report };
    }
    case 'simulate': {
      return { agent, kind: 'simulate', mode };
    }
    default: {
      return { kind: 'tag', tag };
    }
  }
};

/** Steps keep their ids, which past runs name. */
export const stepsOf = (drafts: StepDraft[]): NorthCXAutomationStep[] => {
  const used = new Set(drafts.map(({ original }) => original?.id));
  return drafts.map((draft) => {
    if (draft.kind === 'other') return draft.original!;
    let id = draft.original?.id;
    for (let n = 1; !id; n++) if (!used.has(`step-${n}`)) id = `step-${n}`;
    used.add(id);
    return { ...settingsOf(draft), id } as NorthCXAutomationStep;
  });
};

/** Running tests or asking an AI takes longer than the two minutes NorthCX allows by default. */
export const MAX_SECONDS = 300;

export const STARTERS: {
  definition: Omit<NorthCXAutomationDefinition, 'id'>;
  description: string;
  /** What the server has to have. */
  needs: 'agents' | 'reports';
}[] = [
  {
    definition: {
      name: 'Test the agent every day',
      steps: [
        { id: 'tests', kind: 'simulate', mode: 'scripted' },
        { ...GATE, id: 'any-failed' },
        {
          id: 'alert',
          kind: 'alert',
          severity: 'warning',
          text: 'An agent failed its daily tests',
        },
      ],
      trigger: { everyHours: 24, type: 'schedule' },
    },
    description: 'Runs its tests, and raises an alert if any fail.',
    needs: 'agents',
  },
  {
    definition: {
      name: 'Weekly quality report',
      steps: [{ days: 7, id: 'report', kind: 'report', report: 'quality' }],
      trigger: { everyHours: 168, type: 'schedule' },
    },
    description: 'Keeps how well agents scored each week.',
    needs: 'reports',
  },
];
