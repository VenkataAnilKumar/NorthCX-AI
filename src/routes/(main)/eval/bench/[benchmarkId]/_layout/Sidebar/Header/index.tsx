'use client';

import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import SideBarHeaderLayout from '@/features/NavPanel/SideBarHeaderLayout';
import { benchmarkSidebarBackPath } from '@/features/NorthCXBench/experimentNavigation';
import { useIsNorthCXBenchBenchmark } from '@/features/NorthCXBench/useIsNorthCXBenchBenchmark';

import { useActiveBenchmarkId } from '../useActiveBenchmarkId';
import BenchmarkHead from './BenchmarkHead';

const Header = memo(() => {
  const benchmarkId = useActiveBenchmarkId();
  const { t } = useTranslation('common');
  const northcxBench = useIsNorthCXBenchBenchmark(benchmarkId);
  return (
    <SideBarHeaderLayout
      backTo={benchmarkSidebarBackPath(benchmarkId, northcxBench)}
      left={<BenchmarkHead id={benchmarkId} />}
      breadcrumb={[
        {
          href: `/eval/bench/${benchmarkId}`,
          title: t('tab.eval'),
        },
      ]}
    />
  );
});

export default Header;
