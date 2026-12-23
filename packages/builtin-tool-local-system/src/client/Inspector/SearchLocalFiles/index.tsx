'use client';

import { createSearchLocalFilesInspector } from '@northcx/shared-tool-ui/inspectors';

export const SearchLocalFilesInspector = createSearchLocalFilesInspector({
  noResultsKey: 'builtins.northcx-local-system.inspector.noResults',
  translationKey: 'builtins.northcx-local-system.apiName.searchLocalFiles',
});
