import { describe, expect, it } from 'vitest';

import {
  assertNewBenchmarkStandard,
  assertRunFollowsBenchmark,
  benchmarkProtocolOf,
  keepBenchmarkStandard,
} from './benchmarkStandard';

const judge = { model: 'gemini-3.8-flash', provider: 'google' };
const protocol = { k: 3, maxSteps: 30, timeoutMinutes: 20 };
const northcxBench = { judge, kind: 'northcx-bench', protocol };

describe('NorthCX Bench benchmark standard', () => {
  it('requires a judge and run rules when a NorthCX Bench benchmark is made, not an Evaluation Lab one', () => {
    expect(() => assertNewBenchmarkStandard({ kind: 'northcx-bench', protocol })).toThrow(
      'judge model',
    );
    expect(() => assertNewBenchmarkStandard({ judge, kind: 'northcx-bench' })).toThrow('run rules');
    expect(() =>
      assertNewBenchmarkStandard({ ...northcxBench, protocol: { ...protocol, k: 9 } }),
    ).toThrow();
    expect(() => assertNewBenchmarkStandard(northcxBench)).not.toThrow();
    expect(() => assertNewBenchmarkStandard({})).not.toThrow();
    expect(() => assertNewBenchmarkStandard(undefined)).not.toThrow();
  });

  it('keeps the judge and run rules through any update', () => {
    expect(
      keepBenchmarkStandard(
        {
          judge: { model: 'other', provider: 'openrouter' },
          kind: 'northcx-bench',
          protocol: { k: 1, maxSteps: 80, timeoutMinutes: 60 },
        },
        northcxBench,
      ),
    ).toEqual(northcxBench);
    expect(keepBenchmarkStandard({ kind: 'northcx-bench', name: 'x' }, northcxBench)).toEqual({
      ...northcxBench,
      name: 'x',
    });
  });

  it('lets a benchmark made before the rules were fixed set them once', () => {
    expect(keepBenchmarkStandard(northcxBench, { kind: 'northcx-bench' })).toEqual(northcxBench);
    expect(() =>
      keepBenchmarkStandard(
        { kind: 'northcx-bench', protocol: { k: 0 } },
        { kind: 'northcx-bench' },
      ),
    ).toThrow('run rules');
    expect(keepBenchmarkStandard({ name: 'x' }, { name: 'lab' })).toEqual({ name: 'x' });
  });

  it('reads older benchmarks’ complete defaults as their rules', () => {
    expect(benchmarkProtocolOf({ defaults: protocol, kind: 'northcx-bench' })).toEqual(protocol);
    expect(benchmarkProtocolOf({ defaults: { k: 3 }, kind: 'northcx-bench' })).toBeUndefined();
  });

  it('refuses a run that does not follow the benchmark’s judge and rules', () => {
    const follows = {
      judgeModel: judge.model,
      judgeProvider: judge.provider,
      k: 3,
      maxSteps: 30,
      timeout: 20 * 60_000,
    };
    expect(() => assertRunFollowsBenchmark(follows, northcxBench)).not.toThrow();
    for (const change of [
      { k: 1 },
      { maxSteps: 80 },
      { timeout: 60 * 60_000 },
      { judgeModel: 'other' },
      { judgeModel: undefined, judgeProvider: undefined },
    ])
      expect(() => assertRunFollowsBenchmark({ ...follows, ...change }, northcxBench)).toThrow(
        "benchmark's judge",
      );
    expect(() => assertRunFollowsBenchmark({ k: 1 }, { name: 'lab' })).not.toThrow();
  });
});
