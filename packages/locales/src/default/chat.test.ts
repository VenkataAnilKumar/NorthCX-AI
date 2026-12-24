import { createInstance } from 'i18next';
import { expect, it } from 'vitest';

import chat from './chat';

it('names the configured brand in both clauses of the share page disclaimer', async () => {
  const i18n = createInstance();
  await i18n.init({ lng: 'en', resources: { en: { chat } } });

  expect(i18n.t('chat:sharePageDisclaimer', { appName: 'Acme Workspace' })).toBe(
    "Shared by a user. The content reflects their views, not Acme Workspace's, and Acme Workspace takes no responsibility for it.",
  );
});
