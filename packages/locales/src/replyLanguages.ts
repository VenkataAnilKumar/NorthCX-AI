import { matchLocaleTag } from '@lobehub/edge-contract/request-locale';

import { DEFAULT_LANG } from '@/const/locale';

/**
 * The languages an assistant can be asked to reply in, and a message can be translated to.
 * The screens themselves are in English only: see `./resources`.
 */
export const replyLanguageOptions = [
  { label: 'English', value: 'en-US' },
  { label: '简体中文', value: 'zh-CN' },
  { label: '繁體中文', value: 'zh-TW' },
  { label: '日本語', value: 'ja-JP' },
  { label: '한국어', value: 'ko-KR' },
  { label: 'Deutsch', value: 'de-DE' },
  { label: 'Español', value: 'es-ES' },
  { label: 'العربية', value: 'ar' },
  { label: 'Français', value: 'fr-FR' },
  { label: 'Português', value: 'pt-BR' },
  { label: 'Русский', value: 'ru-RU' },
  { label: 'Türkçe', value: 'tr-TR' },
  { label: 'Polski', value: 'pl-PL' },
  { label: 'Nederlands', value: 'nl-NL' },
  { label: 'Italiano', value: 'it-IT' },
  { label: 'Tiếng Việt', value: 'vi-VN' },
  { label: 'Български', value: 'bg-BG' },
  { label: 'فارسی', value: 'fa-IR' },
] as const;

export type ReplyLanguage = (typeof replyLanguageOptions)[number]['value'];

const replyLanguages: readonly ReplyLanguage[] = replyLanguageOptions.map(({ value }) => value);

/** A language tag from a setting, a browser or a chat platform as one of the list, else English. */
export const normalizeReplyLanguage = (tag?: string): ReplyLanguage =>
  matchLocaleTag(tag, replyLanguages) ?? DEFAULT_LANG;

/** Whether a detected language is one this list knows; `en` and `zh` count without a region. */
export const isReplyLanguage = (tag: string): boolean =>
  ['en', 'zh', ...replyLanguages].includes(tag);
