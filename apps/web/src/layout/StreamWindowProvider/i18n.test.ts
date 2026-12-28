import { expect, it } from 'vitest';

import device from '@/locales/default/device';

import { createStreamI18n } from './i18n';

const KEY = 'streaming.ended.close';

it('has the texts of the stream window as soon as it resolves', async () => {
  const i18n = await createStreamI18n();

  expect(i18n.t(KEY, { ns: 'device' })).toBe(device[KEY]);
});
