'use client';

import { Block, Button, confirmModal, Empty, Flexbox, Text, toast } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import { evalCaseVersionOf } from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import { Plus } from 'lucide-react';
import { memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { rankContenders } from '@/features/NorthCXBench/benchmarkRanking';
import { openContenderModal } from '@/features/NorthCXBench/ContenderForm';
import {
  benchmarkProtocolOf,
  describeSettings,
  experimentPartsOf,
  formatPercent,
  isBuiltInBenchmark,
  isNorthCXBenchMeta,
  type NorthCXBenchContender,
  sameContender,
  upsertContenders,
} from '@/features/NorthCXBench/northcxBench';
import {
  useNorthCXBenchBenchmarks,
  useNorthCXBenchDatasets,
  useNorthCXBenchExperiments,
  useNorthCXBenchRuns,
} from '@/features/NorthCXBench/useNorthCXBench';
import { useSavedContenders } from '@/features/NorthCXBench/useSavedContenders';
import { densityTokens } from '@/styles/density.stylex';

const styles = stylex.create({
  container: {
    overflowY: 'auto',
    paddingBlockStart: 56,
    paddingBlockEnd: 32,
    paddingInline: 32,
  },
  table: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1.4fr) 100px 120px 140px',
    columnGap: densityTokens['--northcx-density-content-gap'],
    alignItems: 'center',
  },
  head: {
    paddingBlock: 8,
    paddingInline: densityTokens['--northcx-density-content-gap'],
    fontSize: 12,
    color: cssVar.colorTextSecondary,
  },
  row: {
    paddingBlock: 10,
    paddingInline: densityTokens['--northcx-density-content-gap'],
    borderRadius: cssVar.borderRadius,
    backgroundColor: { 'default': null, ':hover': cssVar.colorFillQuaternary },
  },
  mono: { fontFamily: cssVar.fontFamilyCode, fontVariantNumeric: 'tabular-nums' },
});

/**
 * The account's contenders: every model-plus-settings that ran before, kept
 * so the next experiment is one click, with how often each ran and its best
 * result on a whole case set.
 */
const NorthCXBenchContenders = memo(() => {
  const { t } = useTranslation('eval');
  const { benchmark, contenders, save } = useSavedContenders();
  const builtIn = isBuiltInBenchmark(benchmark);
  const { benchmarks } = useNorthCXBenchBenchmarks();
  const benchmarkIds = useMemo(() => benchmarks.map((b) => b.id), [benchmarks]);
  const { experiments } = useNorthCXBenchExperiments();
  const { data: runs } = useNorthCXBenchRuns(benchmarkIds);
  const { data: datasets } = useNorthCXBenchDatasets(benchmarkIds);
  const labels = {
    reasoning: t('northcxBench.contender.settings.reasoning'),
    temperature: t('northcxBench.contender.settings.temperature'),
    topP: t('northcxBench.contender.settings.topP'),
  };

  const experimentsOf = (contender: NorthCXBenchContender) =>
    experiments.filter(
      (experiment) =>
        isNorthCXBenchMeta(experiment.metadata) &&
        experiment.metadata.contenders.some((c) => sameContender(c, contender)),
    ).length;

  // Best pass rate among completed runs on a whole set that this contender made, on
  // the current version of its cases (earlier versions are history, not a result).
  const bestOf = (contender: NorthCXBenchContender) => {
    const ids = new Set(
      experiments.flatMap((experiment) => {
        const meta = experiment.metadata;
        if (!isNorthCXBenchMeta(meta)) return [];
        // Its run on every dataset the experiment covers.
        const parts = experimentPartsOf(meta);
        return meta.contenders
          .filter((c) => sameContender(c, contender))
          .flatMap((c) => parts.flatMap((part) => part.runIds?.[c.id] ?? []));
      }),
    );
    const contenderRuns = (runs ?? []).filter((run) => ids.has(run.id));
    const rates = (datasets ?? []).flatMap((dataset) =>
      rankContenders(contenderRuns, {
        id: dataset.id,
        caseVersion: evalCaseVersionOf(dataset.metadata),
        k: benchmarkProtocolOf(benchmarks.find((b) => b.id === dataset.benchmarkId))?.k,
      }).contenders.map((entry) => entry.passRate),
    );
    return rates.length > 0 ? Math.max(...rates) : undefined;
  };

  const persist = async (list: NorthCXBenchContender[]) => {
    try {
      await save(list);
      toast.success(t('northcxBench.contenders.saved'));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    }
  };

  const add = () =>
    openContenderModal(
      (contender) => persist(upsertContenders(contenders, [contender])),
      t('northcxBench.contenders.new'),
      t('northcxBench.contender.save.list'),
    );
  const edit = (contender: NorthCXBenchContender) =>
    openContenderModal(
      (edited) => persist(contenders.map((c) => (c.id === contender.id ? edited : c))),
      t('northcxBench.contenders.edit'),
      t('northcxBench.contender.save.list'),
      contender,
    );
  const remove = (contender: NorthCXBenchContender) =>
    confirmModal({
      content: t('northcxBench.contenders.delete.confirm'),
      okButtonProps: { danger: true },
      okText: t('northcxBench.case.delete'),
      onOk: () => persist(contenders.filter((c) => c.id !== contender.id)),
      title: t('northcxBench.case.delete'),
    });

  return (
    <Flexbox className={stylex.props(styles.container).className} flex={1} gap={20}>
      <Flexbox horizontal align={'flex-start'} gap={16} justify={'space-between'}>
        <Flexbox gap={4}>
          <Text as={'h1'} fontSize={24} weight={600}>
            {t('northcxBench.contenders.title')}
          </Text>
          <Text type={'secondary'}>
            {builtIn ? t('northcxBench.contenders.builtIn') : t('northcxBench.contenders.subtitle')}
          </Text>
        </Flexbox>
        {!builtIn && (
          <Button icon={Plus} variant={'primary'} onClick={add}>
            {t('northcxBench.contenders.new')}
          </Button>
        )}
      </Flexbox>

      <Block padding={8} variant={'outlined'}>
        <Flexbox gap={2}>
          <div className={stylex.props(styles.table, styles.head).className}>
            <span>{t('northcxBench.contenders.col.name')}</span>
            <span>{t('northcxBench.contenders.col.model')}</span>
            <span style={{ textAlign: 'right' }}>
              {t('northcxBench.contenders.col.experiments')}
            </span>
            <span style={{ textAlign: 'right' }}>{t('northcxBench.contenders.col.best')}</span>
            <span />
          </div>
          {contenders.length === 0 && <Empty description={t('northcxBench.contenders.empty')} />}
          {contenders.map((contender) => {
            const best = bestOf(contender);
            return (
              <div className={stylex.props(styles.table, styles.row).className} key={contender.id}>
                <Flexbox gap={2} style={{ minWidth: 0 }}>
                  <Text ellipsis weight={500}>
                    {contender.name}
                  </Text>
                  <Text ellipsis fontSize={12} type={'secondary'}>
                    {describeSettings(contender.params, contender.chatConfig, labels) ||
                      t('northcxBench.contender.settings.default')}
                  </Text>
                </Flexbox>
                <Text ellipsis fontSize={12} type={'secondary'}>
                  {contender.model} · {contender.provider}
                </Text>
                <Text
                  className={stylex.props(styles.mono).className}
                  style={{ textAlign: 'right' }}
                >
                  {experimentsOf(contender)}
                </Text>
                <Text
                  className={stylex.props(styles.mono).className}
                  style={{ textAlign: 'right' }}
                >
                  {best === undefined ? '—' : formatPercent(best)}
                </Text>
                <Flexbox horizontal gap={4} justify={'flex-end'}>
                  {!builtIn && (
                    <>
                      <Button size={'small'} variant={'ghost'} onClick={() => edit(contender)}>
                        {t('northcxBench.contenders.edit')}
                      </Button>
                      <Button
                        danger
                        size={'small'}
                        variant={'ghost'}
                        onClick={() => remove(contender)}
                      >
                        {t('northcxBench.case.delete')}
                      </Button>
                    </>
                  )}
                </Flexbox>
              </div>
            );
          })}
        </Flexbox>
      </Block>
    </Flexbox>
  );
});

NorthCXBenchContenders.displayName = 'NorthCXBenchContenders';

export default NorthCXBenchContenders;
