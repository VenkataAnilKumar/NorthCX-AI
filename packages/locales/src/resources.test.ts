import { describe, expect, it } from 'vitest';

import { matchLocale, normalizeLocale } from './resources';

describe('the language of the screens', () => {
  it('knows English', () => {
    expect(matchLocale('en-US')).toBe('en-US');
    expect(matchLocale('EN')).toBe('en-US');
  });

  it.each([undefined, 'fr-FR', 'zh-CN', 'ar', 'unknown'])('falls back to English for %s', (tag) => {
    expect(matchLocale(tag)).toBeUndefined();
    expect(normalizeLocale(tag)).toBe('en-US');
  });
});
