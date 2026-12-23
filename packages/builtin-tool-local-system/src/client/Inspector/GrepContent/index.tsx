'use client';

import { createGrepContentInspector } from '@northcx/shared-tool-ui/inspectors';

export const GrepContentInspector = createGrepContentInspector({
  noResultsKey: 'builtins.northcx-local-system.inspector.noResults',
  translationKey: 'builtins.northcx-local-system.apiName.grepContent',
});
