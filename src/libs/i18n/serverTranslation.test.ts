import { describe, expect, it } from 'vitest';

import { translation } from './serverTranslation';

describe('translation', () => {
  it('reads a namespace and fills in the values', async () => {
    const { t } = await translation('metadata');

    expect(t('chat.title', { appName: 'NorthCX' })).toBe(
      'NorthCX · Customer service agents your team supervises',
    );
  });

  it('returns the key when no file has it', async () => {
    const { t } = await translation('metadata');

    expect(t('missing.key')).toBe('missing.key');
  });
});
