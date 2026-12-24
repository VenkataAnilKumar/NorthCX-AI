'use client';

import { Flexbox } from '@lobehub/ui';
import { memo } from 'react';
import { useNavigate, useParams } from 'react-router';

import { MAX_WIDTH } from '@/const/layoutTokens';
import EnvironmentManager from '@/features/EnvironmentManager';
import EnvironmentDetailPage from '@/features/EnvironmentManager/EnvironmentDetailPage';

/**
 * Personal environments, the definitions a run starts from. No menu lists this
 * page; it opens by its address, `/settings/environments`.
 * `/settings/environments/:sub` is one environment's page.
 *
 * No gate: an environment is a definition, and writing one down needs no
 * drive. Only initializing a folder from it does, and that is asked where it
 * happens.
 */
const Page = memo(() => {
  const { sub: environmentId } = useParams<{ sub?: string }>();
  // Personal-only route: plain `navigate` keeps it out of any active workspace.
  const navigate = useNavigate();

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
        onOpenEnvironment={(id) => navigate(`/settings/environments/${encodeURIComponent(id)}`)}
      />
    </Flexbox>
  );
});

Page.displayName = 'EnvironmentsSetting';

export default Page;
