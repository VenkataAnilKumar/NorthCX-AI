import { describe, expect, it } from 'vitest';

import { isReplyLanguage, normalizeReplyLanguage, replyLanguageOptions } from './replyLanguages';

describe('reply languages', () => {
  it('offers French, and 17 others, although the screens are in English only', () => {
    expect(replyLanguageOptions).toContainEqual({ label: 'Français', value: 'fr-FR' });
    expect(replyLanguageOptions).toHaveLength(18);
  });

  it.each([
    ['fr-FR', 'fr-FR'],
    ['fr', 'fr-FR'],
    ['PT-br', 'pt-BR'],
    ['zh', 'zh-CN'],
    ['zh-Hans-CN', 'zh-CN'],
    ['zh-Hant', 'zh-TW'],
    ['ar-EG', 'ar'],
    ['unknown', 'en-US'],
    [undefined, 'en-US'],
  ])('reads %s as %s', (tag, language) => {
    expect(normalizeReplyLanguage(tag)).toBe(language);
  });

  it('recognises a detected language with or without its region', () => {
    expect(isReplyLanguage('fr-FR')).toBe(true);
    expect(isReplyLanguage('zh')).toBe(true);
    expect(isReplyLanguage('klingon')).toBe(false);
  });
});
