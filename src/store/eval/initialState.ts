import { benchmarkInitialState, type BenchmarkSliceState } from './slices/benchmark/initialState';
import { connectorInitialState, type ConnectorSliceState } from './slices/connector/initialState';
import {
  conversationInitialState,
  type ConversationSliceState,
} from './slices/conversation/initialState';
import { datasetInitialState, type DatasetSliceState } from './slices/dataset/initialState';
import {
  experimentInitialState,
  type ExperimentSliceState,
} from './slices/experiment/initialState';
import {
  northcxBenchInitialState,
  type NorthCXBenchSliceState,
} from './slices/northcxBench/initialState';
import { runInitialState, type RunSliceState } from './slices/run/initialState';
import { testCaseInitialState, type TestCaseSliceState } from './slices/testCase/initialState';

export interface EvalStoreState
  extends
    BenchmarkSliceState,
    ConnectorSliceState,
    ConversationSliceState,
    DatasetSliceState,
    ExperimentSliceState,
    NorthCXBenchSliceState,
    RunSliceState,
    TestCaseSliceState {}

export const initialState: EvalStoreState = {
  ...benchmarkInitialState,
  ...connectorInitialState,
  ...conversationInitialState,
  ...datasetInitialState,
  ...experimentInitialState,
  ...northcxBenchInitialState,
  ...runInitialState,
  ...testCaseInitialState,
};
