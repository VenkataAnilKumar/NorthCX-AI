import { AskUserQuestionInspector } from '@northcx/builtin-tool-user-interaction/client';
import type { BuiltinInspector } from '@northcx/types';

import { NorthCXAgentApiName } from '../../types';
import { AnalyzeMediaInspector } from './AnalyzeMedia';
import { CallSubAgentInspector } from './CallSubAgent';
import { ClearTodosInspector } from './ClearTodos';
import { CreatePlanInspector } from './CreatePlan';
import { CreateTodosInspector } from './CreateTodos';
import { UpdatePlanInspector } from './UpdatePlan';
import { UpdateTodosInspector } from './UpdateTodos';
import { VentInspector } from './Vent';

/**
 * NorthCX Agent Inspector Components Registry
 *
 * Inspector components customize the title/header area
 * of tool calls in the conversation UI.
 */
export const NorthCXAgentInspectors: Record<string, BuiltinInspector> = {
  [NorthCXAgentApiName.analyzeMedia]: AnalyzeMediaInspector as BuiltinInspector,
  [NorthCXAgentApiName.askUserQuestion]: AskUserQuestionInspector as BuiltinInspector,
  [NorthCXAgentApiName.callSubAgent]: CallSubAgentInspector as BuiltinInspector,
  [NorthCXAgentApiName.clearTodos]: ClearTodosInspector as BuiltinInspector,
  [NorthCXAgentApiName.createPlan]: CreatePlanInspector as BuiltinInspector,
  [NorthCXAgentApiName.createTodos]: CreateTodosInspector as BuiltinInspector,
  [NorthCXAgentApiName.updatePlan]: UpdatePlanInspector as BuiltinInspector,
  [NorthCXAgentApiName.updateTodos]: UpdateTodosInspector as BuiltinInspector,
  [NorthCXAgentApiName.vent]: VentInspector as BuiltinInspector,
};
