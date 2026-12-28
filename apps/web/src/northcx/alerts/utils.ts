import type { NorthCXAlertEvent, NorthCXAlertRule } from '@northcx/types';

/** The daily AI limit is not measured over a period or a number of answers. */
export const isLimit = ({ metric }: Pick<NorthCXAlertRule, 'metric'>) =>
  metric === 'daily_limit_used';

export const inSeconds = ({ metric }: Pick<NorthCXAlertRule, 'metric'>) =>
  metric === 'p95_latency_seconds';

const PERIODS: Record<number, string> = {
  15: 'the last 15 minutes',
  60: 'the last hour',
  240: 'the last 4 hours',
  1440: 'the last 24 hours',
};

export const periodName = (minutes: number) => PERIODS[minutes] ?? `the last ${minutes} minutes`;

/** The periods to choose from, with the one a rule has now if it is another. */
export const periodsFor = (minutes: number) =>
  [...new Set([...Object.keys(PERIODS).map(Number), minutes])].sort((a, b) => a - b);

const percent = (share: number) => `${Number((share * 100).toPrecision(3))}%`;

const CONDITIONS: Record<string, (than: string) => string> = {
  error_rate: (than) => `${than} of answers fail`,
  escalation_rate: (than) => `${than} of answers end with a handover to a person`,
  fallback_model_rate: (than) => `a backup model gives ${than} of the AI’s answers`,
  guardrail_block_rate: (than) => `safety rules step in on ${than} of answers`,
  tool_error_rate: (than) => `an action fails in ${than} of the answers that use one`,
};

/** When a rule raises its alert, as the end of a sentence. */
export const whenOf = (rule: NorthCXAlertRule) => {
  const { above, metric, minSamples, threshold, windowMinutes } = rule;
  if (isLimit(rule))
    return threshold === 1 ? 'the limit is used up' : `${percent(threshold)} of the limit is used`;
  const than = above ? 'more than' : 'less than';
  const what = inSeconds(rule)
    ? `1 in 20 answers takes ${than} ${threshold} seconds`
    : CONDITIONS[metric](`${than} ${percent(threshold)}`);
  return `${what} in ${periodName(windowMinutes)}, counting at least ${minSamples}`;
};

/** A threshold as the form shows it: seconds, or a percentage. */
export const shownThreshold = (rule: NorthCXAlertRule) =>
  String(inSeconds(rule) ? rule.threshold : Number((rule.threshold * 100).toPrecision(3)));

/** What was typed, as the agent server takes it, or what is wrong with it. */
export const thresholdOf = (rule: NorthCXAlertRule, text: string): number | string => {
  const typed = text.trim().replace(',', '.').replace(/\s*%$/, '');
  const value = /^\d{1,4}(\.\d)?$/.test(typed) ? Number(typed) : 0;
  if (inSeconds(rule))
    return value >= 1 && value <= 3600 ? value : 'Write a number of seconds, from 1 to 3600.';
  const most = isLimit(rule) ? 99 : 100;
  return value >= 0.1 && value <= most
    ? Number((value / 100).toFixed(4))
    : `Write a percentage up to ${most}, like 10.`;
};

export const countOfAnswers = (text: string) => {
  const typed = text.replaceAll(/[\s,.]/g, '');
  return /^\d{1,5}$/.test(typed) && Number(typed) > 0 ? Number(typed) : undefined;
};

/** Addresses as people type them: on lines of their own, or with commas between. */
export const addressesOf = (text: string) => text.split(/[\s,;]+/).filter(Boolean);

/** Whether people were told about an alert outside the app. */
export const toldOf = ({ delivery, email }: Pick<NorthCXAlertEvent, 'delivery' | 'email'>) => {
  const ways = [
    ['Email', email],
    ['Webhook', delivery],
  ] as const;
  const said = ways.flatMap(([name, way]) => {
    if (!way || way.status === 'not_configured') return [];
    if (way.status === 'sent') return [`${name} sent`];
    return [way.status === 'retrying' ? `${name} on its way` : `${name} failed`];
  });
  return said.join(', ') || 'Only shown here';
};
