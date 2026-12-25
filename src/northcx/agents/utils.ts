import type {
  NorthCXAction,
  NorthCXAgentSpec,
  NorthCXAgentTemplate,
  NorthCXChecklist,
  NorthCXReleaseRequest,
  NorthCXTryAnswer,
  NorthCXTryTurn,
} from '@northcx/types';
import { diffWordsWithSpace } from 'diff';
import isEqual from 'fast-deep-equal';

import { humanize, idFrom } from '@/northcx/shared/format';
import { testTitle } from '@/northcx/shared/testing';

/** The parts of an agent the form can change. The rest of its definition is kept as it is. */
export interface AgentDraft {
  /** Actions whose every use waits for a person. */
  always: string[];
  instructions: string;
  /** The agent writes drafts, and a person sends every reply. */
  reviewed: boolean;
  tools: string[];
}

export const agentDraft = (spec: NorthCXAgentSpec): AgentDraft => ({
  always: spec.approvals?.always ?? [],
  instructions: spec.instructions,
  reviewed: spec.shadow ?? false,
  tools: spec.tools,
});

export const specOf = (original: NorthCXAgentSpec, draft: AgentDraft): NorthCXAgentSpec => {
  const { approvals, shadow: _shadow, ...rest } = original;
  const { always: _, ...otherApprovals } = approvals ?? {};
  const always = draft.always.filter((name) => draft.tools.includes(name));
  const next = { ...otherApprovals, ...(always.length > 0 && { always }) };
  return {
    ...rest,
    ...(Object.keys(next).length > 0 && { approvals: next }),
    instructions: draft.instructions,
    ...(draft.reviewed && { shadow: true }),
    tools: draft.tools,
  };
};

/** It changes something, and nothing would make it wait for a person. */
export const isUnsupervised = (action: NorthCXAction, always: string[]) =>
  action.effect === 'write' && !action.approval && !always.includes(action.name);

/** Gives or takes away an action. One that could run unsupervised starts out waiting for a person. */
export const toggleAction = (draft: AgentDraft, action: NorthCXAction, on: boolean): AgentDraft => {
  const without = draft.always.filter((name) => name !== action.name);
  return {
    ...draft,
    always: on && isUnsupervised(action, without) ? [...without, action.name] : without,
    tools: on ? [...draft.tools, action.name] : draft.tools.filter((name) => name !== action.name),
  };
};

/** What an agent of this kind can be given, and what it still has that the server no longer offers. */
export const actionsFor = (spec: NorthCXAgentSpec, catalog: NorthCXAction[]) => ({
  missing: spec.tools.filter((name) => !catalog.some((action) => action.name === name)),
  offered: catalog.filter(({ audience }) => audience === (spec.audience ?? 'customer')),
});

type TemplateParameter = NorthCXAgentTemplate['parameters'][number];

/** The template asks for the name of an action rather than for words. */
export const picksAction = ({ name }: TemplateParameter) => name.endsWith('_tool');

export const describeParameter = ({ description, name }: TemplateParameter) =>
  description ? description.replaceAll(/\btool\b/g, 'action') : humanize(name);

/** Templates decide by themselves when to act, so an action nothing would hold back is not offered. */
export const actionsForTemplate = ({ audience }: NorthCXAgentTemplate, catalog: NorthCXAction[]) =>
  catalog.filter((action) => action.audience === audience && !isUnsupervised(action, []));

/** Actions the template cannot do without and that nobody can choose. */
export const missingFor = (
  { parameters, requiresTools }: NorthCXAgentTemplate,
  catalog: NorthCXAction[],
) => {
  const chosen = new Set(parameters.filter(picksAction).map((one) => one.default));
  return requiresTools.filter(
    (name) => name && !chosen.has(name) && !catalog.some((action) => action.name === name),
  );
};

/** The server takes 2 to 40 characters, starting with a letter. */
export const agentIdFrom = (name: string) => {
  const id = idFrom(name, '')
    .replace(/^[^a-z]+/, '')
    .slice(0, 40)
    .replace(/-+$/, '');
  return id.length > 1 ? id : undefined;
};

const SHOWN = new Set(['approvals', 'instructions', 'shadow', 'tools']);

/** What differs between two definitions of one agent. */
export const changesBetween = (before: NorthCXAgentSpec, after: NorthCXAgentSpec) => {
  const always = { after: agentDraft(after).always, before: agentDraft(before).always };
  // Not by their text: the database gives the same settings back in another order.
  const same = (key: string) => isEqual(before[key], after[key]);
  return {
    added: after.tools.filter((name) => !before.tools.includes(name)),
    /** Every use of these now waits for a person. */
    held: always.after.filter((name) => !always.before.includes(name)),
    instructions:
      before.instructions === after.instructions
        ? undefined
        : diffWordsWithSpace(before.instructions, after.instructions),
    /** Uses of these no longer all wait for a person. */
    loosened: always.before.filter(
      (name) => !always.after.includes(name) && after.tools.includes(name),
    ),
    other: [...new Set([...Object.keys(before), ...Object.keys(after)])]
      .filter((key) => !SHOWN.has(key) && !same(key))
      .sort(),
    removed: before.tools.filter((name) => !after.tools.includes(name)),
    /** Whether a person sends every reply from now on, if that changes. */
    reviewed:
      (before.shadow ?? false) === (after.shadow ?? false) ? undefined : (after.shadow ?? false),
  };
};

export const isUnchanged = (changes: ReturnType<typeof changesBetween>) =>
  !changes.instructions &&
  changes.reviewed === undefined &&
  [changes.added, changes.held, changes.loosened, changes.other, changes.removed].every(
    (names) => names.length === 0,
  );

const CHECKS: Record<string, string> = {
  alerts: 'No alerts right now',
  no_rollout: 'No gradual release is running',
  not_live: 'It is not live already',
  permission: 'Your access key may make it live',
  scenarios: 'Every needed test passed',
  staged: 'Tried in staging first',
  valid: 'The setup has no mistakes',
};

/** NorthCX lists at most this many reasons for a check. */
const MAX_REASONS = 5;

/** NorthCX gives one long sentence for each test, all in one line. This names only the tests that ran and failed. */
const testsDetail = (detail: string) => {
  const reasons = [...detail.matchAll(/test '([^']+)' (has not been run|failed|was skipped)/g)];
  if (reasons.length === 0)
    return detail.replace('required scenarios', 'needed tests').replace(
      /(?<=action they test: ).+$/,
      (names) =>
        `${names
          .split(', ')
          .map((name) => `“${testTitle({ name })}”`)
          .join(', ')}.`,
    );
  const bad = reasons.filter(([, , what]) => what !== 'has not been run');
  if (bad.length === 0) return 'Some of them have not been run on this version.';
  const names = bad.map(([, name]) => `“${testTitle({ name })}”`).join(', ');
  return `Did not pass: ${names}${reasons.length === MAX_REASONS ? ', and there may be more' : ''}.`;
};

/** The checks that matter to the reader. Staging only counts on a server that insists on it. */
export const releaseChecks = ({ checks }: NorthCXChecklist) =>
  checks
    .filter(
      ({ key, status }) =>
        status !== 'info' &&
        !(key === 'staged' && status !== 'fail') &&
        !(key === 'not_live' && status === 'pass'),
    )
    .map((check) => ({
      ...check,
      detail:
        check.key === 'scenarios'
          ? testsDetail(check.detail)
          : check.key === 'permission' && check.status === 'fail'
            ? 'Ask an administrator to do it.'
            : check.detail,
      title: CHECKS[check.key] ?? check.title,
    }));

/** What waits for a second person on one version, and why the last request came to nothing, if it did. */
export const requestsOn = (requests: NorthCXReleaseRequest[], version: number) => {
  const [latest, ...older] = requests.filter(
    (request) => request.version === version && request.environment !== 'dev',
  );
  return {
    refused: latest?.status === 'rejected' || latest?.status === 'failed' ? latest : undefined,
    waiting: [latest, ...older].filter((request) => request?.status === 'pending'),
  };
};

/** Who gets an agent once it is live, as the start of a sentence. */
export const usersOf = ({ audience }: Pick<NorthCXAgentSpec, 'audience'>) =>
  audience === 'staff' ? 'Your team' : 'Customers';

export interface Exchange {
  answer: NorthCXTryAnswer;
  message: string;
}

/** NorthCX accepts at most this many earlier exchanges with a message to try. */
const MAX_EXCHANGES = 20;

/** What was said so far. A message the agent did not answer is left out, as NorthCX takes turns only. */
export const historyOf = (exchanges: Exchange[]): NorthCXTryTurn[] =>
  exchanges
    .filter(({ answer }) => answer.reply)
    .slice(-MAX_EXCHANGES)
    .flatMap(({ answer, message }) => [
      { role: 'user' as const, text: message },
      { role: 'assistant' as const, text: answer.reply },
    ]);
