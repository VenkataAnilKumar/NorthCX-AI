'use client';

import { defineFixtures, single } from './_helpers';

export default defineFixtures({
  identifier: 'northcx-skill-store',
  fixtures: {
    importSkill: single({
      content: 'preview-builder',
      pluginState: {
        name: 'preview-builder',
        status: 'updated',
        success: true,
      },
    }),
  },
});
