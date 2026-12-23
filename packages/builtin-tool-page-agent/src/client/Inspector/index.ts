import { createRunCommandInspector } from '@northcx/shared-tool-ui/inspectors';
import type { BuiltinInspector } from '@northcx/types';

import { DocumentApiName } from '../../types';
import { EditTitleInspector } from './EditTitle';
import { GetPageContentInspector } from './GetPageContent';
import { InitPageInspector } from './InitPage';
import { ModifyNodesInspector } from './ModifyNodes';
import { ReplaceTextInspector } from './ReplaceText';

/**
 * Page Agent Inspector Components Registry
 *
 * Inspector components customize the title/header area
 * of tool calls in the conversation UI.
 */
export const PageAgentInspectors: Record<string, BuiltinInspector> = {
  [DocumentApiName.bash]: createRunCommandInspector(
    'builtins.northcx-page-agent.apiName.bash',
  ) as BuiltinInspector,
  [DocumentApiName.editTitle]: EditTitleInspector as BuiltinInspector,
  [DocumentApiName.getPageContent]: GetPageContentInspector as BuiltinInspector,
  [DocumentApiName.initPage]: InitPageInspector as BuiltinInspector,
  [DocumentApiName.modifyNodes]: ModifyNodesInspector as BuiltinInspector,
  [DocumentApiName.replaceText]: ReplaceTextInspector as BuiltinInspector,
};
