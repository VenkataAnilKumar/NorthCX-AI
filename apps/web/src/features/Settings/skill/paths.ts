import type { ConnectorVisibility } from '@northcx/types';

import type { ToolDetailType } from './features/SkillDetail';
import { encodeMobileSelection, MOBILE_SELECTION_PARAM } from './mobileSelection';

/** The installed skills page. */
export const SKILL_SETTINGS_PATH = '/settings/skill';

/** The connectors page: connected apps and MCP servers. */
export const CONNECTOR_SETTINGS_PATH = '/settings/connector';

/**
 * A connector's detail on the connectors page (`?open=<type>:<identifier>`), on
 * the workspace tab its row is listed under so the detail resolves that row.
 */
export const buildConnectorDetailPath = (
  identifier: string,
  type: ToolDetailType,
  visibility?: ConnectorVisibility,
): string => {
  const params = new URLSearchParams({
    [MOBILE_SELECTION_PARAM]: encodeMobileSelection({ identifier, type }),
  });
  if (visibility === 'private') params.set('visibility', visibility);
  return `${CONNECTOR_SETTINGS_PATH}?${params.toString()}`;
};

/** Where an assistant's "Manage library" opens. */
export const getManageLibraryPath = (kind?: string): string =>
  kind === 'skills' ? SKILL_SETTINGS_PATH : CONNECTOR_SETTINGS_PATH;
