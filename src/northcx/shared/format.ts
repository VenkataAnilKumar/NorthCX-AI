import type { NorthCXRate } from '@northcx/types';

/** `issue_refund` → `Issue refund`; `order_id` → `Order`. */
export const humanize = (name: string) => {
  const words = name.replace(/_id$/, '').replaceAll(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const agentName = (id?: string | null) => (id ? `${humanize(id)} agent` : 'Conversation');

export const formatValue = (value: unknown): string =>
  value !== null && typeof value === 'object'
    ? JSON.stringify(value)
    : String(value ?? 'Not given');

export const formatRate = ({ value }: NorthCXRate) =>
  value === null ? 'No data' : `${Math.round(value * 100)}%`;

/** NorthCX times are seconds since 1970. */
export const formatAgo = (seconds: number, now = Date.now()) => {
  const minutes = Math.max(0, Math.floor((now / 1000 - seconds) / 60));
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} h`;
  return `${Math.floor(minutes / (60 * 24))} d`;
};

export const formatTime = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** An id NorthCX accepts, made from a name; a name without a to z or digits gets the fallback. */
export const idFrom = (name: string, fallback: string) =>
  name
    .normalize('NFKD')
    .replaceAll(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll(/[^\da-z]+/g, '-')
    .slice(0, 60)
    .replaceAll(/^-+|-+$/g, '') || fallback;

export const countOf = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** One phrase on each line. */
export const phrasesOf = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

export const seconds = (value: number) =>
  value > 0 && value < 0.1 ? 'under 0.1 s' : `${value.toFixed(value < 10 ? 1 : 0)} s`;

export const outOf = ({ denominator, numerator }: NorthCXRate) => `${numerator} of ${denominator}`;

/** An amount someone typed: null when empty, undefined when it is not an amount. */
export const amountOf = (text: string) => {
  const typed = text.trim().replace(',', '.');
  if (!typed) return null;
  return /^\d+(\.\d{1,2})?$/.test(typed) && Number(typed) > 0 ? Number(typed) : undefined;
};

export const formatMoney = (amount: number | string, currency: string) =>
  new Intl.NumberFormat('en-US', { currency, style: 'currency' }).format(Number(amount));
