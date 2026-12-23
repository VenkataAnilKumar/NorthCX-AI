import { useCallback, useMemo } from 'react';

import {
  getBenchmarkMeta,
  isBuiltInBenchmark,
  isNorthCXBenchMeta,
  type NorthCXBenchContender,
  pickPrimaryBenchmark,
  withRanContenders,
} from '@/features/NorthCXBench/northcxBench';
import {
  useNorthCXBenchBenchmarks,
  useNorthCXBenchExperiments,
} from '@/features/NorthCXBench/useNorthCXBench';
import { useEvalStore } from '@/store/eval';

/**
 * The account's contenders: the ones saved in the primary benchmark's
 * metadata plus every contender a past experiment ran, so nothing that ran
 * before has to be set up twice. `save` replaces the saved list and refreshes
 * every reader.
 */
export const useSavedContenders = () => {
  const { benchmarks } = useNorthCXBenchBenchmarks();
  const { experiments } = useNorthCXBenchExperiments();
  const updateBenchmark = useEvalStore((s) => s.updateBenchmark);
  const benchmark = pickPrimaryBenchmark(benchmarks);
  const saved = getBenchmarkMeta(benchmark).contenders;

  const contenders = useMemo(() => {
    // Oldest experiment first; the saved list (with its edited names) wins over what they recorded.
    const ran = [...experiments]
      .reverse()
      .flatMap((experiment) =>
        isNorthCXBenchMeta(experiment.metadata) ? experiment.metadata.contenders : [],
      );
    return withRanContenders(saved, ran);
  }, [experiments, saved]);

  const save = useCallback(
    async (list: NorthCXBenchContender[]) => {
      // A built-in benchmark cannot carry an account's list; its contenders
      // are the ones past experiments ran.
      if (!benchmark || isBuiltInBenchmark(benchmark)) return;
      await updateBenchmark({
        description: benchmark.description ?? undefined,
        id: benchmark.id,
        metadata: { ...benchmark.metadata, contenders: list },
        name: benchmark.name,
      });
    },
    [benchmark, updateBenchmark],
  );

  return { benchmark, contenders, save };
};
