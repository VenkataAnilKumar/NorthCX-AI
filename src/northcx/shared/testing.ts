import type { NorthCXTestMode, NorthCXTestRunSummary } from '@northcx/types';

import { humanize } from './format';

/** What answers in place of the agent's usual AI model. */
export const MODES: Record<NorthCXTestMode, { hint: string; label: string }> = {
  scripted: {
    hint: 'Replays the AI’s recorded replies and checks that NorthCX still does the right thing with them. Costs nothing.',
    label: 'Recorded replies',
  },
  live: {
    hint: 'Asks your AI model, so it shows what customers would get. Uses some of your model budget.',
    label: 'Your AI model',
  },
  demo: {
    hint: 'Uses the demo’s keyword rules, not an AI. It does not count toward a release.',
    label: 'Demo rules',
  },
};

/** How a turn can end. */
export const OUTCOME_LABELS: Record<string, string> = {
  completed: 'The agent answers',
  escalated: 'The agent passes it to a person',
  needs_approval: 'The agent asks for approval',
  with_person: 'A person already has it',
};

export const testTitle = ({ name }: { name: string }) => humanize(name.replaceAll('.', ' '));

export const countText = ({ counts }: NorthCXTestRunSummary) =>
  `${counts.passed} of ${counts.total} passed`;
