import { useCallback } from 'react';

import { newExperimentPath } from '@/features/NorthCXBench/experimentNavigation';
import { useIsNorthCXBenchBenchmark } from '@/features/NorthCXBench/useIsNorthCXBenchBenchmark';
import { useWorkspaceAwareNavigate } from '@/features/Workspace/useWorkspaceAwareNavigate';
import { datasetSelectors, useEvalStore } from '@/store/eval';

import { createRunCreateModal } from './index';

/**
 * The "new run" action of a benchmark page. A Lab benchmark opens the run
 * modal; a NorthCX Bench benchmark, whose runs also open on these Lab pages,
 * goes to NorthCX Bench's new experiment page instead, so its experiments start
 * in one place, with contenders and the benchmark's standard.
 */
export const useCreateRun = (benchmarkId?: string) => {
  const navigate = useWorkspaceAwareNavigate();
  const useFetchBenchmarkDetail = useEvalStore((s) => s.useFetchBenchmarkDetail);
  // The dataset page can open before the benchmark list: load the benchmark to know its side.
  useFetchBenchmarkDetail(benchmarkId);
  const northcxBench = useIsNorthCXBenchBenchmark(benchmarkId);
  const firstDatasetId = useEvalStore((s) => datasetSelectors.datasetList(benchmarkId)(s)[0]?.id);

  const createRun = useCallback(
    (dataset?: { id: string; name?: string }) => {
      if (!benchmarkId) return;
      if (northcxBench) {
        navigate(newExperimentPath(dataset?.id ?? firstDatasetId));
        return;
      }
      createRunCreateModal({ benchmarkId, datasetId: dataset?.id, datasetName: dataset?.name });
    },
    [benchmarkId, firstDatasetId, northcxBench, navigate],
  );

  return { createRun, northcxBench };
};
