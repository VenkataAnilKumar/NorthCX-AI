/**
 * NorthCX Bench and the Evaluation Lab share the eval tables (benchmarks,
 * datasets, experiments, runs). A benchmark or experiment created for NorthCX
 * Bench carries `metadata.kind = 'northcx-bench'`; each surface lists only its
 * own side, so the shared storage never shows through.
 */
export const NORTHCX_BENCH_KIND = 'northcx-bench';

export const isNorthCXBenchKind = (item?: { metadata?: unknown } | null): boolean =>
  !!item &&
  typeof item.metadata === 'object' &&
  item.metadata !== null &&
  (item.metadata as { kind?: unknown }).kind === NORTHCX_BENCH_KIND;
