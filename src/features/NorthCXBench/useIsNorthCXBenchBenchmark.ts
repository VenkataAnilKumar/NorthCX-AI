import { useEvalStore } from '@/store/eval';
import { isNorthCXBenchKind } from '@/store/eval/kinds';

/** Whether this benchmark belongs to NorthCX Bench (the Lab's pages also show NorthCX Bench runs). */
export const useIsNorthCXBenchBenchmark = (benchmarkId?: string) =>
  useEvalStore((s) =>
    benchmarkId
      ? isNorthCXBenchKind(
          s.benchmarkDetailMap[benchmarkId] ?? s.benchmarkList.find((b) => b.id === benchmarkId),
        )
      : false,
  );
