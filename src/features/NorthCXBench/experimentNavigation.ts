/** Accept generated and caller-supplied opaque ids without path/query syntax. */
export const parseExperimentId = (value: string | null): string | undefined =>
  value && /^[\w-]+$/.test(value) ? value : undefined;

export const experimentContextSuffix = (experimentId: string | undefined): string =>
  experimentId ? `?${new URLSearchParams({ experiment: experimentId })}` : '';

const NORTHCX_BENCH_ROOT = '/eval/northcx-bench';

/**
 * Where the Evaluation Lab's run page leads back to. NorthCX Bench opens its runs
 * on that page too, so a NorthCX Bench run returns to NorthCX Bench: the experiment
 * it was started from, else its benchmark.
 */
export const runBackPath = ({
  benchmarkId,
  experimentId,
  northcxBench,
}: {
  benchmarkId: string;
  experimentId?: string | null;
  northcxBench: boolean;
}): string => {
  if (!northcxBench) return `/eval/bench/${benchmarkId}`;
  const experiment = parseExperimentId(experimentId ?? null);
  return experiment
    ? `${NORTHCX_BENCH_ROOT}/experiments/${experiment}`
    : `${NORTHCX_BENCH_ROOT}/benchmarks/${benchmarkId}`;
};

/** The benchmark page on its own side: NorthCX Bench's, or the Evaluation Lab's. */
export const benchmarkHomePath = (benchmarkId: string, northcxBench: boolean): string =>
  northcxBench ? `${NORTHCX_BENCH_ROOT}/benchmarks/${benchmarkId}` : `/eval/bench/${benchmarkId}`;

/** Where the benchmark sidebar's back arrow leads: NorthCX Bench's benchmark page, or the Lab's home. */
export const benchmarkSidebarBackPath = (benchmarkId: string, northcxBench: boolean): string =>
  northcxBench ? benchmarkHomePath(benchmarkId, true) : '/eval';

/**
 * Where a benchmark sidebar's dataset opens: a NorthCX Bench dataset in NorthCX Bench,
 * any other at its benchmark-free Lab address (not the legacy one that redirects there).
 */
export const benchmarkDatasetPath = (datasetId: string, northcxBench: boolean): string =>
  northcxBench ? `${NORTHCX_BENCH_ROOT}/datasets/${datasetId}` : `/eval/datasets/${datasetId}`;

/**
 * NorthCX Bench's one place to start an experiment, opened on a dataset's
 * benchmark when one is named. Every "new run / new experiment" button for a
 * NorthCX Bench benchmark leads here, including those on the Evaluation Lab pages
 * its runs open in, so an experiment always starts the same way.
 */
export const newExperimentPath = (datasetId?: string | null): string =>
  `${NORTHCX_BENCH_ROOT}/experiments/new${datasetId ? `?${new URLSearchParams({ dataset: datasetId })}` : ''}`;
