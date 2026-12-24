export type AcceptanceEmbedTheme = 'dark' | 'light';

export interface AcceptanceEmbedConfig {
  embed: boolean;
  theme?: AcceptanceEmbedTheme;
}

export interface AcceptanceConfigureMessage {
  theme: AcceptanceEmbedTheme;
  type: 'northcx:acceptance:configure';
}

const acceptanceDetailPattern = /^\/acceptance\/[^/]+\/?$/;

export const parseAcceptanceEmbedConfig = (url: string | URL): AcceptanceEmbedConfig => {
  const parsed = typeof url === 'string' ? new URL(url) : url;
  const embed =
    acceptanceDetailPattern.test(parsed.pathname) && parsed.searchParams.get('embed') === '1';
  const theme = parsed.searchParams.get('theme');

  return {
    embed,
    theme: embed && (theme === 'dark' || theme === 'light') ? theme : undefined,
  };
};

export const getReferrerOrigin = (referrer: string): string | undefined => {
  if (!referrer) return undefined;

  try {
    const url = new URL(referrer);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : undefined;
  } catch {
    return undefined;
  }
};

export const parseAcceptanceConfigureMessage = (
  event: Pick<MessageEvent, 'data' | 'origin' | 'source'>,
  parentWindow: Window,
  trustedOrigin?: string,
): AcceptanceConfigureMessage | undefined => {
  if (!trustedOrigin || event.source !== parentWindow || event.origin !== trustedOrigin) return;
  if (!event.data || typeof event.data !== 'object' || Array.isArray(event.data)) return;

  const { theme, type } = event.data as Record<string, unknown>;
  if (type !== 'northcx:acceptance:configure' || (theme !== 'dark' && theme !== 'light')) return;

  return { theme, type };
};
