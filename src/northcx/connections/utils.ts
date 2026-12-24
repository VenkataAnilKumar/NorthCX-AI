import type {
  NorthCXChannel,
  NorthCXEmailInput,
  NorthCXEmailSettings,
  NorthCXShop,
  NorthCXShopInput,
  NorthCXShopSettings,
  NorthCXSystem,
  NorthCXSystemReview,
} from '@northcx/types';

import { countOf, humanize } from '@/northcx/shared/format';

/** The channels worth a row: those that are on, and email, which can be set up here. */
export const shownChannels = (channels: NorthCXChannel[]) =>
  channels.filter(({ configured, id }) => configured || id === 'email');

/** The line under a channel's name. */
export const channelStanding = ({
  agents,
  configured,
  enabled,
  id,
  problem,
}: Pick<NorthCXChannel, 'agents' | 'configured' | 'enabled' | 'id' | 'problem'>) => {
  if (!configured) return 'Not set up';
  if (!enabled) return 'Switched off';
  if (problem) return 'Needs attention';
  if (id === 'web') return 'On';
  return `On · ${agents.map(humanize).join(', ')} answers`;
};

/** What the form holds; ports are text while someone types them. */
export type EmailDraft = Record<Exclude<keyof NorthCXEmailInput, 'password'>, string> & {
  password: string;
};

export const draftOf = (settings: NorthCXEmailSettings | null, agent = ''): EmailDraft => ({
  address: settings?.address ?? '',
  agent: settings?.agent ?? agent,
  fromName: settings?.fromName ?? '',
  imapHost: settings?.imapHost ?? '',
  imapPort: String(settings?.imapPort ?? 993),
  password: '',
  smtpHost: settings?.smtpHost ?? '',
  smtpPort: String(settings?.smtpPort ?? 587),
  username: settings?.username ?? '',
});

const ACCOUNT = ['username', 'imapHost', 'imapPort', 'smtpHost', 'smtpPort'] as const;

/** NorthCX asks for the password again when the user name or a server changes. */
export const needsPassword = (draft: EmailDraft, settings: NorthCXEmailSettings | null) =>
  !settings || ACCOUNT.some((key) => draft[key].trim() !== String(settings[key]));

const isPort = (value: string) => /^\d{1,5}$/.test(value.trim()) && Number(value) <= 65_535;

/** What to send, or undefined while something is still missing. */
export const inputOf = (
  draft: EmailDraft,
  settings: NorthCXEmailSettings | null,
): NorthCXEmailInput | undefined => {
  const { imapPort, password, smtpPort, ...texts } = draft;
  const { fromName, ...needed } = texts;
  if (Object.values(needed).some((value) => !value.trim())) return undefined;
  if (!isPort(imapPort) || !isPort(smtpPort)) return undefined;
  if (!password && needsPassword(draft, settings)) return undefined;
  return {
    ...needed,
    fromName,
    imapPort: Number(imapPort),
    ...(password && { password }),
    smtpPort: Number(smtpPort),
  };
};

/** The line under the shop's name. */
export const shopStanding = (shop?: Pick<NorthCXShop, 'problem' | 'settings'>) => {
  if (!shop) return '';
  if (!shop.settings) return 'Not connected';
  if (!shop.settings.enabled) return 'Switched off';
  if (shop.problem) return 'Needs attention';
  return `On · ${shop.settings.address.replace('https://', '')}`;
};

export const usedBy = (agents: string[]) =>
  agents.length ? `Used by ${agents.map(humanize).join(', ')}.` : 'No live agent uses it yet.';

const bare = (address: string) =>
  address
    .trim()
    .toLowerCase()
    .replace(/^https:\/\//, '')
    .replace(/\/+$/, '');

/** NorthCX asks for the key again when the address changes. */
export const sameAddress = (address: string, settings: Pick<NorthCXShopSettings, 'address'>) =>
  bare(address) === bare(settings.address);

/** What to send, or undefined while something is still missing. */
export const shopInputOf = (
  { address, key, secret }: Record<'address' | 'key' | 'secret', string>,
  settings: Pick<NorthCXShopSettings, 'address'> | null,
): NorthCXShopInput | undefined => {
  if (!address.trim()) return undefined;
  if (key.trim() && secret.trim())
    return { address: address.trim(), key: key.trim(), secret: secret.trim() };
  if (key.trim() || secret.trim() || !settings || !sameAddress(address, settings)) return undefined;
  return { address: address.trim() };
};

/** An amount someone typed: null when empty, undefined when it is not an amount. */
export const amountOf = (text: string) => {
  const typed = text.trim().replace(',', '.');
  if (!typed) return null;
  return /^\d+(\.\d{1,2})?$/.test(typed) && Number(typed) > 0 ? Number(typed) : undefined;
};

export const formatMoney = (amount: string, currency: string) =>
  new Intl.NumberFormat('en-US', { currency, style: 'currency' }).format(Number(amount));

/** The line under a system's name. */
export const systemStanding = ({
  actions,
  enabled,
  problem,
}: Pick<NorthCXSystem, 'actions' | 'enabled' | 'problem'>) => {
  if (!enabled) return 'Switched off';
  if (problem) return 'Needs attention';
  return actions.length > 0 ? `On · ${countOf(actions.length, 'action')}` : 'Choose its actions';
};

/** What ticking an action means. */
export const offerNote = ({
  access,
  changed,
}: Pick<NorthCXSystemReview['tools'][number], 'access' | 'changed'>) =>
  [
    changed && 'The system changed it since it was allowed, so it is stopped.',
    access === 'reads'
      ? 'Looks things up, so it runs without a person.'
      : 'Can change something, so a person approves each use.',
  ]
    .filter(Boolean)
    .join(' ');
