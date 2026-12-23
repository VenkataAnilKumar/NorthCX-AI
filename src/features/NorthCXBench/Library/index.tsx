'use client';

import { Button, Empty, Flexbox, Text } from '@lobehub/ui';
import * as stylex from '@stylexjs/stylex';
import { ImportIcon } from 'lucide-react';
import { memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import CaseTable from '@/features/NorthCXBench/CaseTable';
import {
  datasetsOf,
  isViewDataset,
  libraryOf,
  nativeCaseId,
} from '@/features/NorthCXBench/northcxBench';
import { useImportNorthCXBenchDataset } from '@/features/NorthCXBench/useImportDataset';
import {
  useNorthCXBenchBenchmarks,
  useNorthCXBenchDatasets,
} from '@/features/NorthCXBench/useNorthCXBench';
import { useEvalStore } from '@/store/eval';

const styles = stylex.create({
  container: {
    overflowY: 'auto',
    paddingBlockStart: 56,
    paddingBlockEnd: 32,
    paddingInline: 32,
  },
});

/**
 * Compatibility view for previously installed library cases. New datasets
 * can be imported directly without installing a shared library.
 */
const NorthCXBenchLibrary = memo(() => {
  const { t } = useTranslation('eval');
  const importDataset = useImportNorthCXBenchDataset();
  const { benchmarks } = useNorthCXBenchBenchmarks();
  const benchmarkIds = useMemo(() => benchmarks.map((b) => b.id), [benchmarks]);
  const { data: datasets } = useNorthCXBenchDatasets(benchmarkIds);
  const library = libraryOf(datasets);
  // Cases that are also in a built-in dataset of library cases carry its name (Hard 50).
  const views = useMemo(() => datasetsOf(datasets).filter(isViewDataset), [datasets]);
  const viewIds = useMemo(() => views.map((view) => view.id), [views]);
  const { data: viewCases } = useEvalStore.getState().useFetchCasesByDataset(viewIds);
  const memberships = useMemo(() => {
    if (!viewCases) return;
    const names: Record<string, string[]> = {};
    for (const view of views) {
      for (const item of viewCases[view.id] ?? []) {
        (names[nativeCaseId(item)] ??= []).push(view.name);
      }
    }
    return names;
  }, [viewCases, views]);

  return (
    <Flexbox className={stylex.props(styles.container).className} flex={1} gap={20}>
      <Flexbox gap={4}>
        <Text as={'h1'} fontSize={24} weight={600}>
          {t('northcxBench.library.title')}
        </Text>
        <Text type={'secondary'}>{t('northcxBench.library.subtitle')}</Text>
      </Flexbox>

      {library ? (
        <CaseTable
          selectable
          benchmarkIds={benchmarkIds}
          dataset={library}
          memberships={memberships}
        />
      ) : (
        <Empty description={t('northcxBench.library.empty')}>
          <Button
            icon={ImportIcon}
            style={{ marginTop: 16 }}
            variant="primary"
            onClick={() => importDataset()}
          >
            {t('dataset.import.title')}
          </Button>
        </Empty>
      )}
    </Flexbox>
  );
});

NorthCXBenchLibrary.displayName = 'NorthCXBenchLibrary';

export default NorthCXBenchLibrary;
