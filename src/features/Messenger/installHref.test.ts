import { describe, expect, it } from 'vitest';

import { resolveMessengerInstallHref } from './installHref';

describe('resolveMessengerInstallHref', () => {
  it('preserves the configured self-hosted install origin and path prefix', () => {
    expect(resolveMessengerInstallHref('slack', 'https://chat.example.com/northcx/')).toBe(
      'https://chat.example.com/northcx/api/agent/messenger/slack/install',
    );
  });

  it('builds against the desktop remote server URL and tolerates trailing slashes', () => {
    expect(resolveMessengerInstallHref('slack', 'https://app.example.com/')).toBe(
      'https://app.example.com/api/agent/messenger/slack/install',
    );
  });

  it('returns undefined while the origin is not resolved yet', () => {
    expect(resolveMessengerInstallHref('discord', undefined)).toBeUndefined();
    expect(resolveMessengerInstallHref('discord', '')).toBeUndefined();
  });
});
