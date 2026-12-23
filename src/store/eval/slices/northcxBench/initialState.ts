import type { AgentEvalDatasetListItem, AgentEvalRunListItem } from '@northcx/types';

import { createReplicaState, type ReplicaState } from '@/libs/replica';

import type {
  CasesByDataset,
  EvalEnvironmentRow,
  NorthCXBenchCase,
  RunResultsByRun,
} from './projection';

/** Replica views of the NorthCX Bench pages; a missing entry is the loading signal. */
export interface NorthCXBenchSliceState {
  /** Cases of several datasets, keyed by `idSetKey(datasetIds)`. */
  casesByDatasetMap: Record<string, CasesByDataset>;
  casesByDatasetReplica: ReplicaState<CasesByDataset>;
  /** All cases of a dataset, keyed by dataset id. */
  datasetCaseListMap: Record<string, NorthCXBenchCase[]>;
  datasetCaseListReplica: ReplicaState<NorthCXBenchCase[]>;
  /** Case environments of the active scope, under `ENVIRONMENT_LIST_KEY`. */
  environmentListMap: Record<string, EvalEnvironmentRow[]>;
  environmentListReplica: ReplicaState<EvalEnvironmentRow[]>;
  /** Runs of one experiment, keyed by experiment id. */
  experimentRunListMap: Record<string, AgentEvalRunListItem[]>;
  experimentRunListReplica: ReplicaState<AgentEvalRunListItem[]>;
  /** NorthCX Bench datasets, keyed by `idSetKey(benchmarkIds)`. */
  northcxBenchDatasetListMap: Record<string, AgentEvalDatasetListItem[]>;
  northcxBenchDatasetListReplica: ReplicaState<AgentEvalDatasetListItem[]>;
  /** Runs under the NorthCX Bench benchmarks, keyed by `idSetKey(benchmarkIds)`. */
  northcxBenchRunListMap: Record<string, AgentEvalRunListItem[]>;
  northcxBenchRunListReplica: ReplicaState<AgentEvalRunListItem[]>;
  /** Per-case results of several runs, keyed by `idSetKey(runIds)`. */
  runResultsByRunMap: Record<string, RunResultsByRun>;
  runResultsByRunReplica: ReplicaState<RunResultsByRun>;
}

export const northcxBenchInitialState: NorthCXBenchSliceState = {
  casesByDatasetMap: {},
  casesByDatasetReplica: createReplicaState(),
  datasetCaseListMap: {},
  datasetCaseListReplica: createReplicaState(),
  environmentListMap: {},
  environmentListReplica: createReplicaState(),
  experimentRunListMap: {},
  experimentRunListReplica: createReplicaState(),
  northcxBenchDatasetListMap: {},
  northcxBenchDatasetListReplica: createReplicaState(),
  northcxBenchRunListMap: {},
  northcxBenchRunListReplica: createReplicaState(),
  runResultsByRunMap: {},
  runResultsByRunReplica: createReplicaState(),
};
