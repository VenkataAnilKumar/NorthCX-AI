import i18next from 'i18next';
import resourcesToBackend from 'i18next-resources-to-backend';
import { initReactI18next } from 'react-i18next';

import { DEFAULT_LANG } from '@/const/locale';
import { unwrapESMModule } from '@/utils/esm/unwrapESMModule';
import { loadI18nNamespaceModule } from '@/utils/i18n/loadI18nNamespaceModule';

export const createWorkbenchI18n = () => {
  const instance = i18next
    .createInstance()
    .use(initReactI18next)
    .use(
      resourcesToBackend(async (_lng: string, ns: string) =>
        unwrapESMModule(await loadI18nNamespaceModule(ns)),
      ),
    );

  return {
    init: () =>
      instance.init({
        defaultNS: 'common',
        fallbackLng: DEFAULT_LANG,
        interpolation: { escapeValue: false },
        keySeparator: false,
        lng: DEFAULT_LANG,
        ns: [],
        react: {
          bindI18nStore: 'added',
          useSuspense: false,
        },
        showSupportNotice: false,
      }),
    instance,
  };
};
