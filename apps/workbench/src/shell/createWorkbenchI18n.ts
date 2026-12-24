import i18next from 'i18next';
import resourcesToBackend from 'i18next-resources-to-backend';
import { initReactI18next } from 'react-i18next';

import { DEFAULT_LANG } from '@/const/locale';
import { unwrapESMModule } from '@/utils/esm/unwrapESMModule';
import { loadI18nNamespaceModule } from '@/utils/i18n/loadI18nNamespaceModule';

export const workbenchNamespaces = ['verify'] as const;

export const loadWorkbenchNamespace = async (ns: string) =>
  unwrapESMModule(await loadI18nNamespaceModule(ns));

export const loadWorkbenchResources = async () => {
  const entries = await Promise.all(
    workbenchNamespaces.map(async (ns) => [ns, await loadWorkbenchNamespace(ns)] as const),
  );

  return Object.fromEntries(entries) as Record<string, unknown>;
};

export const createWorkbenchI18n = (bundledResources?: Record<string, unknown>) => {
  const resources = bundledResources ? { [DEFAULT_LANG]: bundledResources } : undefined;

  const instance = i18next
    .createInstance()
    .use(initReactI18next)
    .use(resourcesToBackend((_lng: string, ns: string) => loadWorkbenchNamespace(ns)));

  return {
    init: (params: { initAsync?: boolean } = {}) =>
      instance.init({
        defaultNS: 'verify',
        fallbackLng: DEFAULT_LANG,
        initAsync: params.initAsync ?? true,
        interpolation: { escapeValue: false },
        keySeparator: false,
        lng: DEFAULT_LANG,
        ns: [],
        partialBundledLanguages: true,
        react: {
          bindI18nStore: 'added',
          useSuspense: false,
        },
        resources,
        showSupportNotice: false,
      }),
    instance,
  };
};
