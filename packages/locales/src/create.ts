import i18n from 'i18next';
import resourcesToBackend from 'i18next-resources-to-backend';
import { initReactI18next } from 'react-i18next';

import { DEFAULT_LANG } from '@/const/locale';
import { getDebugConfig } from '@/envs/debug';
// Sync load bundled fallback resources without Suspense on first render.
import defaultChat from '@/locales/default/chat';
import defaultCommon from '@/locales/default/common';
import defaultError from '@/locales/default/error';
import defaultHome from '@/locales/default/home';
import { isOnServerSide } from '@/utils/env';
import { unwrapESMModule } from '@/utils/esm/unwrapESMModule';
import { loadI18nNamespaceModule } from '@/utils/i18n/loadI18nNamespaceModule';

const defaultResources = {
  chat: defaultChat,
  common: defaultCommon,
  error: defaultError,
  home: defaultHome,
};

// The sidebars (inbox entry, topic list and its project groups) render on every
// full page load. Without Suspense, `useTranslation` shows raw keys such as
// `sidebar.title` until its namespace arrives, so start loading these right
// after init instead of waiting for the sidebars to mount and ask for them.
const shellNamespaces = ['notification', 'project', 'topic'];

const { I18N_DEBUG, I18N_DEBUG_BROWSER, I18N_DEBUG_SERVER } = getDebugConfig();
const debugMode = (I18N_DEBUG ?? isOnServerSide) ? I18N_DEBUG_SERVER : I18N_DEBUG_BROWSER;

export const createI18nNext = () => {
  let instance = i18n;
  instance = instance
    .use(initReactI18next)
    .use(
      resourcesToBackend(async (_lng: string, ns: string) =>
        unwrapESMModule(await loadI18nNamespaceModule(ns)),
      ),
    );
  return {
    init: (params: { initAsync?: boolean } = {}) => {
      const { initAsync = true } = params;
      const initPromise = instance.init({
        debug: debugMode,
        defaultNS: ['error', 'common', 'chat'],
        fallbackLng: DEFAULT_LANG,
        initAsync,
        ns: [],

        // The first render has its texts at once, without Suspense.
        resources: { [DEFAULT_LANG]: defaultResources },
        // Keep backend loading enabled for namespaces that are not preloaded above.
        partialBundledLanguages: true,

        interpolation: {
          escapeValue: false,
        },
        react: {
          // NOT `bindI18nStore: 'added'`: that subscribes every `useTranslation` consumer
          // to every lazily-loaded bundle, so each namespace arrival re-renders the whole
          // app — ~30 full-tree passes during boot. Components waiting on their own
          // namespace are already covered by react-i18next's `!ready` path.
          useSuspense: false,
        },
        keySeparator: false,

        lng: DEFAULT_LANG,
        // Silence the Locize promotional console.info printed on init (i18next >= 25)
        showSupportNotice: false,
      });

      void initPromise.then(() => instance.loadNamespaces(shellNamespaces));

      return initPromise;
    },
    instance,
  };
};
