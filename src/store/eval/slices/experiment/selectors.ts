import { isNorthCXBenchKind } from '@/store/eval/kinds';
import type { EvalStore } from '@/store/eval/store';

const experimentList = (s: EvalStore) => s.experimentList;
/** The Evaluation Lab's experiments: everything that is not NorthCX Bench's. */
const agentExperimentList = (s: EvalStore) =>
  s.experimentList.filter((experiment) => !isNorthCXBenchKind(experiment));
const isExperimentListInit = (s: EvalStore) => s.experimentListInit;
const getExperimentDetailById = (id: string) => (s: EvalStore) => s.experimentDetailMap[id];

export const experimentSelectors = {
  agentExperimentList,
  experimentList,
  getExperimentDetailById,
  isExperimentListInit,
};
