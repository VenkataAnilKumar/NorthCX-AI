import { DEFAULT_LANG } from '@/const/locale';
import { type Locales } from '@/locales/resources';

/** The language of the screens, and of what is asked of outside catalogues. */
const currentLanguage = (): Locales => DEFAULT_LANG;

export const globalGeneralSelectors = { currentLanguage };
