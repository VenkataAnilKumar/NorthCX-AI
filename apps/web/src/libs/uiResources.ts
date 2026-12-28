import * as builtin from '@lobehub/ui/es/i18n/resources/en/index';

import ui from '@/locales/default/ui';

/** The component library's texts, with ours where we word them differently. */
export const uiResources = {
  app: { ...Object.assign({}, ...Object.values(builtin)), ...ui } as Record<string, string>,
};
