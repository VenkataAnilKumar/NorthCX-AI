import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';

import enUS from '../../locales/src/default/project';

const artboardKeys = (resource: Record<string, string>) =>
  Object.fromEntries(Object.entries(resource).filter(([key]) => key.startsWith('artboard.')));

export const initViewerI18n = () =>
  i18next.use(initReactI18next).init({
    defaultNS: 'project',
    fallbackLng: 'en-US',
    interpolation: { escapeValue: false },
    keySeparator: false,
    lng: 'en-US',
    ns: ['project'],
    resources: {
      'en-US': { project: artboardKeys(enUS) },
    },
  });
