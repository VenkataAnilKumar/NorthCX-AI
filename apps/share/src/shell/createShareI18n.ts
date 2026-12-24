import i18next from 'i18next';
import resourcesToBackend from 'i18next-resources-to-backend';
import { initReactI18next } from 'react-i18next';

import { DEFAULT_LANG } from '@/const/locale';
import { unwrapESMModule } from '@/utils/esm/unwrapESMModule';
import { loadI18nNamespaceModule } from '@/utils/i18n/loadI18nNamespaceModule';

export type ShareResources = Record<string, Record<string, string>>;

// `error` is preloaded rather than fetched on demand: the boundary that needs
// it renders when something already failed, and a chunk-load failure is exactly
// the case where the client can never fetch the dictionary to correct itself.
export const shareNamespaces = ['chat', 'error', 'pageShare'] as const;

export const loadShareNamespace = async (ns: string) =>
  unwrapESMModule(await loadI18nNamespaceModule(ns));

export const loadShareResources = async () => {
  const entries = await Promise.all(
    shareNamespaces.map(async (ns) => [ns, await loadShareNamespace(ns)] as const),
  );

  return Object.fromEntries(entries) as ShareResources;
};

const translationOptions = {
  interpolation: { escapeValue: false },
  keySeparator: false,
  showSupportNotice: false,
} as const;

// Loader-side copy: a bare instance, so react-i18next's global instance stays the one rendering.
export const createShareT = (resources: ShareResources) => {
  const instance = i18next.createInstance();

  void instance.init({
    ...translationOptions,
    initAsync: false,
    lng: DEFAULT_LANG,
    resources: { [DEFAULT_LANG]: resources },
  });

  return instance.getFixedT(DEFAULT_LANG, 'chat');
};

export const loadShareT = async () => createShareT(await loadShareResources());

export const createShareI18n = (bundledResources?: ShareResources) => {
  const resources = bundledResources ? { [DEFAULT_LANG]: bundledResources } : undefined;

  const instance = i18next
    .createInstance()
    .use(initReactI18next)
    .use(resourcesToBackend((_lng: string, ns: string) => loadShareNamespace(ns)));

  return {
    init: (params: { initAsync?: boolean } = {}) =>
      instance.init({
        ...translationOptions,
        defaultNS: 'chat',
        fallbackLng: DEFAULT_LANG,
        initAsync: params.initAsync ?? true,
        lng: DEFAULT_LANG,
        ns: [],
        partialBundledLanguages: true,
        react: {
          bindI18nStore: 'added',
          useSuspense: false,
        },
        resources,
      }),
    instance,
  };
};
