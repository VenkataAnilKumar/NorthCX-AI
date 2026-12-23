'use client';

import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import SideBarHeaderLayout from '@/features/NavPanel/SideBarHeaderLayout';
import { NORTHCX_BENCH_PATH } from '@/features/NorthCXBench/northcxBench';

/**
 * NorthCX Bench sits next to the Evaluation Lab under the one `/eval` entry (the
 * segmented switch at the top), so its breadcrumb is its own name, like the
 * Lab's is — not a step below the Lab.
 */
const Header = memo(() => {
  const { t } = useTranslation('eval');
  return (
    <SideBarHeaderLayout
      breadcrumb={[{ href: NORTHCX_BENCH_PATH, title: t('northcxBench.title') }]}
    />
  );
});

export default Header;
