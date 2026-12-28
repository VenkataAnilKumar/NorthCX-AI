import { globalGeneralSelectors } from '@/store/global/selectors';

const getCurrentLanguage = () => globalGeneralSelectors.currentLanguage();

export const globalHelpers = { getCurrentLanguage };
