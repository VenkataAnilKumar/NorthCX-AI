import type { RouterRuntimeRequestContext } from '@northcx/types';

interface RouterInstance {
  apiType: string;
  models?: string[];
  options: {
    accessKeyId?: string;
    accessKeySecret?: string;
    apiKey?: string;
    apiVersion?: string;
    baseURL?: string;
    baseURLOrAccountID?: string;
    dangerouslyAllowBrowser?: boolean;
    region?: string;
    sessionToken?: string;
  };
}

interface NorthCXRouterRuntimeOptions {
  id: string;
  routers: (options: any, runtimeContext: RouterRuntimeRequestContext) => Promise<RouterInstance[]>;
}

export const northcxRouterRuntimeOptions: NorthCXRouterRuntimeOptions = {
  id: 'northcx',

  routers: async (_options, { model: _model }) => {
    return [];
  },
};
