import type { NorthCXCosts, NorthCXLimitsInput } from '@northcx/types';

import { amountOf, formatMoney, humanize } from '@/northcx/shared/format';

/** An amount too small to show in cents still says that something was spent. */
export const formatCost = (amount: number, currency: string) =>
  amount > 0 && amount < 0.005
    ? `under ${formatMoney(0.01, currency)}`
    : formatMoney(amount, currency);

/** An amount on the axis, which can be a small part of a cent. */
export const costTick = (amount: number, currency: string) =>
  new Intl.NumberFormat('en-US', {
    currency,
    maximumSignificantDigits: 2,
    style: 'currency',
  }).format(amount);

/** `openai:gpt-x` → `gpt-x (openai)`. */
export const modelName = (model: string) => {
  const at = model.indexOf(':');
  return at < 0 ? model : `${model.slice(at + 1)} (${model.slice(0, at)})`;
};

/** What the models were used for besides conversations, by NorthCX's own names. */
const USES: Record<string, string> = {
  'automations': 'Checks inside automations',
  'drafting': 'Drafting agents, tests and automations',
  'quality checks': 'Quality checks',
  'questions about figures': 'Questions about your figures',
  'reply suggestions': 'Suggested replies for your team',
  'safety checks': 'Safety checks outside a conversation',
  'simulations': 'Simulations with the real model',
  'staff chat': 'Staff chat',
  'summaries': 'Summaries outside a conversation',
  'tasks': 'Research tasks',
};

export const purposeName = (use: string) => USES[use] ?? humanize(use);

/** Every day of the period, with nothing on the days that have no use. */
export const daysOf = ({ days, rows }: Pick<NorthCXCosts, 'days' | 'rows'>, now = Date.now()) => {
  const DAY = 86_400;
  const today = Math.floor(now / 1000 / DAY) * DAY;
  const used = new Map<string, { cost: number; tokens: number }>();
  for (const { cost, day, tokens } of rows) {
    const sum = used.get(day) ?? { cost: 0, tokens: 0 };
    used.set(day, { cost: sum.cost + cost, tokens: sum.tokens + tokens });
  }
  return Array.from({ length: days }, (_, i) => {
    const start = today - (days - 1 - i) * DAY;
    const day = new Date(start * 1000).toISOString().slice(0, 10);
    return { cost: 0, start, tokens: 0, ...used.get(day) };
  });
};

export const limitReached = ({ limits, today }: Pick<NorthCXCosts, 'limits' | 'today'>) =>
  (limits.dailyTokenLimit !== null && today.tokens >= limits.dailyTokenLimit) ||
  (limits.dailyMoneyLimit !== null && today.cost >= limits.dailyMoneyLimit);

/** The models whose use counts as zero although this server can call them. */
export const withoutPrice = ({ prices }: Pick<NorthCXCosts, 'prices'>) =>
  prices.models.filter(({ counts, inUse }) => inUse && !counts).map(({ model }) => model);

/** A whole number as people type it: null when empty, undefined when it is not one. */
const tokensOf = (text: string) => {
  const typed = text.replaceAll(/[\s,.]/g, '');
  if (!typed) return null;
  return /^\d+$/.test(typed) && Number(typed) >= 1000 ? Number(typed) : undefined;
};

export interface LimitsDraft {
  currency: string;
  money: string;
  tokens: string;
}

/** What the form would save, or what is wrong with it. */
export const limitsOf = ({ currency, money, tokens }: LimitsDraft): NorthCXLimitsInput | string => {
  const dailyMoneyLimit = amountOf(money);
  const dailyTokenLimit = tokensOf(tokens);
  const code = currency.trim().toUpperCase();
  if (dailyMoneyLimit === undefined) return 'Write the amount like 20 or 20.50.';
  if (dailyTokenLimit === undefined) return 'Write a whole number of tokens, 1,000 or more.';
  if (!/^[A-Z]{3}$/.test(code)) return 'Write the currency as three letters, such as USD or EUR.';
  return { currency: code, dailyMoneyLimit, dailyTokenLimit };
};

/** A price as people type it, 0 included: null when empty, undefined when it is not one. */
export const priceOf = (text: string) => {
  const typed = text.trim().replace(',', '.');
  if (!typed) return null;
  return /^\d{1,6}(\.\d{1,4})?$/.test(typed) ? Number(typed) : undefined;
};
