import type { NorthCXChannel, NorthCXEmailInput, NorthCXEmailSettings } from '@northcx/types';

import { humanize } from '@/northcx/shared/format';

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
