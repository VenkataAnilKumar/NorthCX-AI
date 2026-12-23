import { RunCommandRender } from '@northcx/shared-tool-ui/renders';
import type { BuiltinRender } from '@northcx/types';

import { DocumentApiName } from '../../types';
import ModifyNodesRender from './ModifyNodes';

/**
 * Page Agent Render Components Registry
 *
 * Render components customize how tool results are displayed to users.
 */
export const PageAgentRenders: Record<string, BuiltinRender | null> = {
  [DocumentApiName.bash]: RunCommandRender as BuiltinRender,
  [DocumentApiName.initPage]: null,
  [DocumentApiName.modifyNodes]: ModifyNodesRender as BuiltinRender,
};
