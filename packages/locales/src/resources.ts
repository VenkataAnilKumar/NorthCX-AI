import { matchLocaleTag } from '@lobehub/edge-contract/request-locale';

import { DEFAULT_LANG } from '@/const/locale';

import type resources from './default';

/** The languages the screens exist in. */
export const locales = ['en-US'] as const;

export type DefaultResources = typeof resources;
export type NS = keyof DefaultResources;
export type Locales = (typeof locales)[number];

export const matchLocale = (locale?: string): Locales | undefined =>
  matchLocaleTag(locale, locales);

export const normalizeLocale = (locale?: string): Locales => matchLocale(locale) ?? DEFAULT_LANG;
