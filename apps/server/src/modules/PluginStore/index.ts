import urlJoin from 'url-join';

import { DEFAULT_LANG } from '@/const/locale';
import { appEnv } from '@/envs/app';

export class PluginStore {
  /** The plugin index set in PLUGINS_INDEX_URL. Without one the store is empty. */
  private readonly baseUrl?: string;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl || appEnv.PLUGINS_INDEX_URL;
  }

  getPluginList = async (): Promise<any[]> => {
    if (!this.baseUrl) return [];

    try {
      const res = await fetch(urlJoin(this.baseUrl, `index.${DEFAULT_LANG}.json`), {
        next: {
          revalidate: 3600,
        },
      });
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
