'use client';

import { AccordionRoot, Flexbox } from '@lobehub/ui';
import { LayoutDashboard } from 'lucide-react';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { ICON_SIZE } from '@/const/iconSize';
import NavItem from '@/features/NavPanel/components/NavItem';
import { benchmarkHomePath } from '@/features/NorthCXBench/experimentNavigation';
import { useIsNorthCXBenchBenchmark } from '@/features/NorthCXBench/useIsNorthCXBenchBenchmark';
import { useWorkspaceAwareNavigate } from '@/features/Workspace/useWorkspaceAwareNavigate';
import WorkspaceLink from '@/features/Workspace/WorkspaceLink';

import DatasetList from './DatasetList';
import RunList from './RunList';
import { useActiveBenchmarkSidebarRoute } from './useActiveBenchmarkSidebarRoute';

const Body = memo(() => {
  const { t } = useTranslation('eval');
  const { activeKey, benchmarkId } = useActiveBenchmarkSidebarRoute();
  const navigate = useWorkspaceAwareNavigate();
  // A NorthCX Bench run opens here; its dashboard is NorthCX Bench's benchmark page.
  const northcxBench = useIsNorthCXBenchBenchmark(benchmarkId);
  const dashboardPath = benchmarkHomePath(benchmarkId || '', northcxBench);

  return (
    <Flexbox gap={8} paddingInline={4}>
      <Flexbox paddingInline={4}>
        <WorkspaceLink
          to={dashboardPath}
          onClick={(e) => {
            e.preventDefault();
            navigate(dashboardPath);
          }}
        >
          <NavItem
            active={activeKey === 'overview'}
            icon={LayoutDashboard}
            iconSize={ICON_SIZE.sm}
            title={t('sidebar.dashboard')}
          />
        </WorkspaceLink>
      </Flexbox>
      <AccordionRoot
        defaultValue={['datasets', 'runs']}
        indicatorPlacement="inline"
        style={{ gap: 8 }}
      >
        <DatasetList activeKey={activeKey} benchmarkId={benchmarkId || ''} itemKey="datasets" />
        <RunList activeKey={activeKey} benchmarkId={benchmarkId || ''} itemKey="runs" />
      </AccordionRoot>
    </Flexbox>
  );
});

export default Body;
