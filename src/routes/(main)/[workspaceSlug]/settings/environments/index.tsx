'use client';

import { Flexbox } from '@lobehub/ui';
import { memo } from 'react';
import { useParams } from 'react-router';

import { MAX_WIDTH } from '@/const/layoutTokens';
import EnvironmentManager from '@/features/EnvironmentManager';
import EnvironmentDetailPage from '@/features/EnvironmentManager/EnvironmentDetailPage';
import { useWorkspaceAwareNavigate } from '@/features/Workspace/useWorkspaceAwareNavigate';

/**
 * Workspace environments: what members have published together with the
 * caller's own private items, marked with a lock. The header filter narrows the
 * list to everything, the shared ones or the caller's private ones. No menu
 * lists this page; it opens by its address.
 *
 * New items start private, so creating one cannot quietly publish it; its row
 * menu publishes it.
 */
const WorkspaceEnvironmentsSetting = memo(() => {
  const { sub: environmentId } = useParams<{ sub?: string }>();
  const navigate = useWorkspaceAwareNavigate();

  if (environmentId)
    return (
      <Flexbox style={{ maxWidth: MAX_WIDTH, width: '100%' }}>
        <EnvironmentDetailPage
          environmentId={environmentId}
          key={environmentId}
          onBack={() => navigate('/settings/environments')}
        />
      </Flexbox>
    );

  return (
    <Flexbox style={{ maxWidth: MAX_WIDTH, width: '100%' }}>
      <EnvironmentManager
        createVisibility={'private'}
        onOpenEnvironment={(id) => navigate(`/settings/environments/${encodeURIComponent(id)}`)}
      />
    </Flexbox>
  );
});

WorkspaceEnvironmentsSetting.displayName = 'WorkspaceEnvironmentsSetting';

export default WorkspaceEnvironmentsSetting;
