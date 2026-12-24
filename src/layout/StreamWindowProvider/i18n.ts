import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';

import { DEFAULT_LANG } from '@/const/locale';
import device from '@/locales/default/device';
import electron from '@/locales/default/electron';

export const createStreamI18n = async () => {
  const instance = i18next.createInstance().use(initReactI18next);

  await instance.init({
    interpolation: { escapeValue: false },
    keySeparator: false,
    lng: DEFAULT_LANG,
    ns: ['device', 'electron'],
    react: { useSuspense: false },
    resources: { [DEFAULT_LANG]: { device, electron } },
    showSupportNotice: false,
  });

  return instance;
};
