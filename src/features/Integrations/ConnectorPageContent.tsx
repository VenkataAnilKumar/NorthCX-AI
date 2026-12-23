'use client';

import { type ComponentType, memo } from 'react';

import type { ConnectorPageId } from './connectorPage';
import RepositoryAccess from './Github/RepositoryAccess';
import WorkspaceAccess from './Linear/WorkspaceAccess';

const ACCESS: Record<ConnectorPageId, ComponentType> = {
  github: RepositoryAccess,
  linear: WorkspaceAccess,
};

/** The integration half of a connector page. */
const ConnectorPageContent = memo<{ identifier: ConnectorPageId }>(({ identifier }) => {
  const Access = ACCESS[identifier];

  return <Access />;
});

ConnectorPageContent.displayName = 'ConnectorPageContent';

export default ConnectorPageContent;
