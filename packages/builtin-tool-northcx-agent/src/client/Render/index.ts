import { AskUserQuestionRender } from '@northcx/builtin-tool-user-interaction/client';

import { NorthCXAgentApiName } from '../../types';
import CallSubAgentRender from './CallSubAgent';
import CreatePlan from './CreatePlan';
import TodoListRender from './TodoList';

/**
 * NorthCX Agent Tool Render Components Registry
 *
 * Sub-agent dispatch operations render a card showing the dispatched
 * task(s). Plan operations render the PlanCard UI. Todo operations
 * share a single TodoList render.
 */
export const NorthCXAgentRenders = {
  [NorthCXAgentApiName.askUserQuestion]: AskUserQuestionRender,
  [NorthCXAgentApiName.callSubAgent]: CallSubAgentRender,

  // Plan operations render the PlanCard UI
  [NorthCXAgentApiName.createPlan]: CreatePlan,
  [NorthCXAgentApiName.updatePlan]: CreatePlan,

  // All todo operations render the same TodoList UI
  [NorthCXAgentApiName.clearTodos]: TodoListRender,
  [NorthCXAgentApiName.createTodos]: TodoListRender,
  [NorthCXAgentApiName.updateTodos]: TodoListRender,
};

export { default as CallSubAgentRender } from './CallSubAgent';
export { default as CreatePlan, PlanCard } from './CreatePlan';
export type { TodoListRenderState } from './TodoList';
export { default as TodoListRender, TodoListUI } from './TodoList';
