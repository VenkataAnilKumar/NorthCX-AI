import type { AgentEvalExperimentListItem } from '@northcx/types';
import { useMemo } from 'react';

import { isNorthCXBenchBenchmark, isNorthCXBenchMeta } from '@/features/NorthCXBench/northcxBench';
import { useEvalStore } from '@/store/eval';
import type { NorthCXBenchCase } from '@/store/eval/slices/northcxBench/projection';

interface PollConfig {
  refreshInterval?: number;
}

/** Benchmarks flagged `metadata.kind = 'northcx-bench'` (usually one). */
export const useNorthCXBenchBenchmarks = () => {
  const benchmarkList = useEvalStore((s) => s.benchmarkList);
  const useFetchBenchmarks = useEvalStore((s) => s.useFetchBenchmarks);
  const swr = useFetchBenchmarks();
  const benchmarks = useMemo(() => benchmarkList.filter(isNorthCXBenchBenchmark), [benchmarkList]);
  return { ...swr, benchmarks };
};

/** Experiments created by NorthCX Bench, newest first. */
export const useNorthCXBenchExperiments = () => {
  const experimentList = useEvalStore((s) => s.experimentList);
  const isInit = useEvalStore((s) => s.experimentListInit);
  const useFetchExperiments = useEvalStore((s) => s.useFetchExperiments);
  const swr = useFetchExperiments();
  const experiments = useMemo(
    () =>
      (experimentList as AgentEvalExperimentListItem[])
        .filter((experiment) => isNorthCXBenchMeta(experiment.metadata))
        .sort(
          (a, b) =>
            new Date(b.updatedAt ?? b.createdAt ?? 0).getTime() -
            new Date(a.updatedAt ?? a.createdAt ?? 0).getTime(),
        ),
    [experimentList],
  );
  return { ...swr, experiments, isInit };
};

/** The case set an overview talks about and a new experiment starts from. */
export { pickDefaultDataset } from '@/features/NorthCXBench/northcxBench';

/** Case sets of the NorthCX Bench benchmarks, plus the standalone imported ones. */
export const useNorthCXBenchDatasets = (benchmarkIds: string[]) =>
  useEvalStore.getState().useFetchNorthCXBenchDatasets(benchmarkIds);

/** Every run under the NorthCX Bench benchmarks, newest first. */
export const useNorthCXBenchRuns = (benchmarkIds: string[], config?: PollConfig) =>
  useEvalStore.getState().useFetchNorthCXBenchRuns(benchmarkIds, config);

/** The runs of one experiment (one per contender). */
export const useExperimentRuns = (experimentId: string | undefined, config?: PollConfig) =>
  useEvalStore.getState().useFetchExperimentRuns(experimentId, config);

/** Per-case results of several runs, keyed by run id. */
export const useRunResultsMap = (runIds: string[], config?: PollConfig) =>
  useEvalStore.getState().useFetchRunResultsByRun(runIds, config);

export { fetchDatasetCases } from '@/store/eval/slices/northcxBench/fetchers';
export type { NorthCXBenchCase } from '@/store/eval/slices/northcxBench/projection';

/** The environment fields a case carries itself (not those of its shared environment). */
export const ownEnvironmentOf = (testCase: NorthCXBenchCase): Record<string, any> | undefined =>
  testCase.environment ? (testCase.environmentOverrides ?? {}) : testCase.content?.environment;

/** All cases of a dataset, in benchmark order. */
export const useDatasetCases = (datasetId: string | undefined) =>
  useEvalStore.getState().useFetchDatasetCases(datasetId);
