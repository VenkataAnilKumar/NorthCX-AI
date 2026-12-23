import {
  LOCALE_QUERY_PARAM,
  resolveRequestLocale as resolveWithVocabulary,
} from '@lobehub/edge-contract/request-locale';
import { parse } from 'cookie';

import { DEFAULT_LANG, NORTHCX_LOCALE_COOKIE } from '@/const/locale';

import { type Locales, locales, normalizeLocale } from './resources';

/** The page language: `?hl=`, then the language someone chose, then their browser's. */
export const resolveRequestLocale = (request: Request): Locales => {
  // The library reads a cookie with another name, so the chosen language is read here.
  const chosen = parse(request.headers.get('cookie') ?? '')[NORTHCX_LOCALE_COOKIE];
  const inAddress = new URL(request.url).searchParams.get(LOCALE_QUERY_PARAM);
  if (!inAddress && chosen && chosen !== 'auto') return normalizeLocale(chosen);

  return resolveWithVocabulary(request, { fallback: DEFAULT_LANG as Locales, tags: locales });
};
