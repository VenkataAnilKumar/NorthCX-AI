import urlJoin from 'url-join';

import { DEFAULT_LANG, isLocaleNotSupport } from '@/const/locale';
import { appEnv } from '@/envs/app';
import { type Locales } from '@/locales/resources';
import { normalizeLocale } from '@/locales/resources';

export class PluginStore {
  /** The plugin index set in PLUGINS_INDEX_URL. Without one the store is empty. */
  private readonly baseUrl?: string;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl || appEnv.PLUGINS_INDEX_URL;
  }

  private getPluginIndexUrl = (baseUrl: string, lang: Locales = DEFAULT_LANG) => {
    if (isLocaleNotSupport(lang)) return baseUrl;
    return urlJoin(baseUrl, `index.${normalizeLocale(lang)}.json`);
  };

  getPluginList = async (locale?: string): Promise<any[]> => {
    if (!this.baseUrl) return [];

    try {
      let res = await fetch(this.getPluginIndexUrl(this.baseUrl, locale as Locales), {
        next: {
          revalidate: 3600,
        },
      });
      if (!res.ok) {
        res = await fetch(this.getPluginIndexUrl(this.baseUrl, DEFAULT_LANG), {
          next: {
            revalidate: 3600,
          },
        });
      }
      if (!res.ok) return [];
      const json = await res.json();
      return json.plugins ?? [];
    } catch (e) {
      console.error('[getPluginListError] failed to fetch plugin list, error detail:');
      console.error(e);
      return [];
    }
  };
}
