'use client';

import { Avatar, cssVar, Icon } from '@lobehub/ui';
import { McpIcon } from '@lobehub/ui/icons';
import { getComposioAppByIdentifier, getNorthCXSkillProviderById } from '@northcx/const';
import { memo } from 'react';

import { ICON_SIZE } from '@/const/iconSize';
import type { AgentBoundConnector } from '@/store/tool/slices/connector/types';

import { RowMoreMenu } from './RowActions';
import SkillListRow from './SkillListRow';

/**
 * A row in the unified settings' "Agent Connectors" section.
 *
 * Drawn like the base connector rows, with the owning agent as its summary.
 * Opening it shows the shared ConnectorDetail, keyed by connector id because an
 * agent connector can have the same identifier as a base one.
 */
const AgentConnectorItem = memo<{
  connector: AgentBoundConnector;
  onSelect: () => void;
}>(({ connector, onSelect }) => {
  // Resolve the same brand icon a base connector of this identifier would use;
  // fall back to the generic MCP icon for custom/unknown connectors.
  const brand =
    getComposioAppByIdentifier(connector.identifier) ??
    getNorthCXSkillProviderById(connector.identifier);

  const renderIcon = () => {
    if (brand) {
      const { icon, label } = brand;
      if (typeof icon === 'string') return <Avatar alt={label} avatar={icon} size={20} />;
      return <Icon fill={cssVar.colorText} icon={icon} size={ICON_SIZE.xl} />;
    }
    return <Icon icon={McpIcon} size={ICON_SIZE.xl} />;
  };

  return (
    <SkillListRow
      extra={<RowMoreMenu onOpenDetail={onSelect} />}
      icon={renderIcon}
      // The owning agent is what sets this row apart from a base connector.
      summary={connector.agentTitle || undefined}
      title={brand?.label || connector.name || connector.identifier}
      onClick={onSelect}
    />
  );
});

AgentConnectorItem.displayName = 'AgentConnectorItem';

export default AgentConnectorItem;
