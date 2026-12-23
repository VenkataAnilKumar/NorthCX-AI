import { AskUserQuestionIntervention } from '@northcx/builtin-tool-user-interaction/client';
import type { BuiltinIntervention } from '@northcx/types';

import { NorthCXAgentApiName } from '../../types';
import AddTodoIntervention from './AddTodo';
import ClearTodosIntervention from './ClearTodos';
import CreatePlanIntervention from './CreatePlan';

/**
 * NorthCX Agent Intervention Components Registry
 *
 * Intervention components allow users to review and modify tool parameters
 * before the tool is executed.
 *
 * `askUserQuestion` reuses the standalone user-interaction card: it renders as
 * an inline custom form (not the default approve/reject) — see
 * `isCustomInteractionIdentifier` in customInteractionHandlers.
 */
export const NorthCXAgentInterventions: Record<string, BuiltinIntervention> = {
  [NorthCXAgentApiName.askUserQuestion]: AskUserQuestionIntervention as BuiltinIntervention,
  [NorthCXAgentApiName.clearTodos]: ClearTodosIntervention as BuiltinIntervention,
  [NorthCXAgentApiName.createPlan]: CreatePlanIntervention as BuiltinIntervention,
  [NorthCXAgentApiName.createTodos]: AddTodoIntervention as BuiltinIntervention,
};

export { default as AddTodoIntervention } from './AddTodo';
export { default as ClearTodosIntervention } from './ClearTodos';
export { default as CreatePlanIntervention } from './CreatePlan';
