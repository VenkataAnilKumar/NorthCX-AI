import urlJoin from 'url-join';

import { DEFAULT_LANG } from '@/const/locale';
import { appEnv } from '@/envs/app';
import { EdgeConfig } from '@/server/services/edgeConfig';
import { CacheRevalidate, CacheTag } from '@/types/discover';

export class AssistantStore {
  /** The assistant index set in AGENTS_INDEX_URL. Without one the store is empty. */
  private readonly baseUrl?: string;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl || appEnv.AGENTS_INDEX_URL;
  }

  getAgentIndex = async (): Promise<any[]> => {
    if (!this.baseUrl) return [];

    let res: Response;
    try {
      res = await fetch(urlJoin(this.baseUrl, `index.${DEFAULT_LANG}.json`), {
        cache: 'force-cache',
        next: { revalidate: CacheRevalidate.List, tags: [CacheTag.Discover, CacheTag.Assistants] },
      });

      if (!res.ok) {
        console.warn('fetch agent index error:', await res.text());
        return [];
      }

      const data: any = await res.clone().json();

      if (EdgeConfig.isEnabled()) {
        // Get the assistant whitelist from Edge Config
        const edgeConfig = new EdgeConfig();

        const { whitelist, blacklist } = await edgeConfig.getAgentRestrictions();

        // use whitelist mode first
        if (whitelist && whitelist?.length > 0) {
          data.agents = data.agents.filter((item: any) => whitelist.includes(item.identifier));
        }

        // if no whitelist, use blacklist mode
        else if (blacklist && blacklist?.length > 0) {
          data.agents = data.agents.filter((item: any) => !blacklist.includes(item.identifier));
        }
      }

      return data.agents;
    } catch (e) {
      // it means failed to fetch
      if ((e as Error).message.includes('fetch failed')) {
        return [];
      }

      console.error(`[AgentIndexFetchError] failed to fetch agent index, error detail:`);
      console.error(e);
      if (res!) {
        console.error(`status code: ${res?.status}`, await res.text());
      }

      throw e;
    }
  };

  getAgent = async (identifier: string): Promise<any> => {
    if (!this.baseUrl) return;

    const res = await fetch(urlJoin(this.baseUrl, `${identifier}.${DEFAULT_LANG}.json`), {
      cache: 'force-cache',
      next: {
        revalidate: CacheRevalidate.Details,
        tags: [CacheTag.Discover, CacheTag.Assistants],
      },
    });
    if (!res.ok) return;
    const data = await res.json();
    return data;
  };
}
