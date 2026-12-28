import { describe, expect, it } from 'vitest';

import { createAuthI18n } from './createAuthI18n';

describe('createAuthI18n', () => {
  it('has the deleted-account retry text from the first render', async () => {
    const { init, instance } = createAuthI18n();

    await init({ initAsync: false });

    expect(
      instance.t('codes.DELETED_ACCOUNT_EMAIL_WITH_RETRY_AFTER_DAYS', {
        count: 4,
        ns: 'authError',
      }),
    ).toBe(
      'This email belongs to a recently deleted account and can be used again in about 4 days. To sign up now, use a different email.',
    );
  });
});
