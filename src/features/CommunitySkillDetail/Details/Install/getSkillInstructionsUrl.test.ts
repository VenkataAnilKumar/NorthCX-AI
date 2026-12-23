import { afterEach, describe, expect, it, vi } from 'vitest';

import { getSkillInstructionsUrl } from './getSkillInstructionsUrl';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('getSkillInstructionsUrl', () => {
  it('points nowhere until a marketplace is configured', () => {
    vi.stubGlobal('__SERVER_CONFIG__', undefined);
    vi.stubEnv('NEXT_PUBLIC_MARKET_BASE_URL', '');

    expect(getSkillInstructionsUrl('meeting-notes')).toBe(
      'https://marketplace.invalid/s/skills/meeting-notes',
    );
  });

  it('does not reuse the API address when only the Market API URL is configured', () => {
    vi.stubGlobal('__SERVER_CONFIG__', { clientEnv: { marketBaseUrl: 'https://api.example.com' } });
    vi.stubEnv('NEXT_PUBLIC_MARKET_BASE_URL', 'https://build.example.com');

    expect(getSkillInstructionsUrl('meeting-notes')).toBe(
      'https://marketplace.invalid/s/skills/meeting-notes',
    );
  });

  it.each(['https://market.example.com', 'https://market.example.com/'])(
    'should use the dedicated installation URL configuration: %s',
    (marketSkillInstallBaseUrl) => {
      vi.stubGlobal('__SERVER_CONFIG__', {
        clientEnv: { marketBaseUrl: 'https://api.example.com', marketSkillInstallBaseUrl },
      });
      vi.stubEnv('NEXT_PUBLIC_MARKET_BASE_URL', 'https://build.example.com');

      expect(getSkillInstructionsUrl('meeting-notes')).toBe(
        'https://market.example.com/s/skills/meeting-notes',
      );
    },
  );

  it('should preserve a configured base path and encode the identifier', () => {
    vi.stubGlobal('__SERVER_CONFIG__', {
      clientEnv: { marketSkillInstallBaseUrl: 'https://market.example.com/base/' },
    });

    expect(getSkillInstructionsUrl('team/meeting notes')).toBe(
      'https://market.example.com/base/s/skills/team%2Fmeeting%20notes',
    );
  });
});
