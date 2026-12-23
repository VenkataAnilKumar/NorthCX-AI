'use client';

import { createSearchLocalFilesInspector } from '@northcx/shared-tool-ui/inspectors';

export const SearchLocalFilesInspector = createSearchLocalFilesInspector({
  noResultsKey: 'builtins.northcx-cloud-sandbox.inspector.noResults',
  translationKey: 'builtins.northcx-cloud-sandbox.apiName.searchLocalFiles',
});
