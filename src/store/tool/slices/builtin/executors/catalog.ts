import { agentBuilderExecutor } from '@northcx/builtin-tool-agent-builder/executor';
import { agentManagementExecutor } from '@northcx/builtin-tool-agent-management/executor';
import { auvExecutor } from '@northcx/builtin-tool-auv/client/executor';
import { browserExecutor } from '@northcx/builtin-tool-browser/client/executor';
import { calculatorExecutor } from '@northcx/builtin-tool-calculator/executor';
import { cloudSandboxExecutor } from '@northcx/builtin-tool-cloud-sandbox/executor';
import { credsExecutor } from '@northcx/builtin-tool-creds/executor';
import { dashboardExecutor } from '@northcx/builtin-tool-dashboard/client/executor';
import { goalExecutor } from '@northcx/builtin-tool-goal/client/executor';
import { groupAgentBuilderExecutor } from '@northcx/builtin-tool-group-agent-builder/executor';
import { groupManagementExecutor } from '@northcx/builtin-tool-group-management/executor';
import { imageGenerationExecutor } from '@northcx/builtin-tool-image-generation/executor';
import { knowledgeBaseExecutor } from '@northcx/builtin-tool-knowledge-base/client/executor';
import { lobeAgentExecutor } from '@northcx/builtin-tool-lobe-agent/client/executor';
import { memoryExecutor } from '@northcx/builtin-tool-memory/executor';
import { taskExecutor } from '@northcx/builtin-tool-task/client/executor';
import { videoGenerationExecutor } from '@northcx/builtin-tool-video-generation/executor';

import type { IBuiltinToolExecutor } from '../types';
import { artboardHookExecutor } from './artboard';
import {
  ampExecutor,
  antigravityExecutor,
  claudeCodeExecutor,
  codeBuddyExecutor,
  codexExecutor,
  copilotExecutor,
  cursorExecutor,
  devinExecutor,
  droidExecutor,
  grokBuildExecutor,
  kimiCodeExecutor,
  openCodeExecutor,
  piExecutor,
  qoderExecutor,
  traeExecutor,
} from './heteroCli';
import { a2uiExecutor } from './lobe-a2ui';
import { activatorExecutor } from './lobe-activator';
import { agentDocumentsExecutor } from './lobe-agent-documents';
import { attachmentsExecutor } from './lobe-attachments';
import { canvasExecutor } from './lobe-canvas';
import { messageExecutor } from './lobe-message';
import { notebookExecutor } from './lobe-notebook';
import { skillStoreExecutor } from './lobe-skill-store';
import { skillsExecutor } from './lobe-skills';
import { userInteractionExecutor } from './lobe-user-interaction';
import { webBrowsing } from './lobe-web-browsing';
import { localSystemExecutorWithGitEffects } from './localSystem';
import { pageAgentHookExecutor, withPageEditHooks } from './pageEdits';

export const builtinToolExecutors = [
  // Hook-only executors for heterogeneous CLI agents —
  // observe their shell tool results via `onAfterCall` (never invoked).
  ampExecutor,
  antigravityExecutor,
  claudeCodeExecutor,
  codeBuddyExecutor,
  codexExecutor,
  copilotExecutor,
  cursorExecutor,
  droidExecutor,
  devinExecutor,
  grokBuildExecutor,
  kimiCodeExecutor,
  openCodeExecutor,
  piExecutor,
  qoderExecutor,
  traeExecutor,
  agentBuilderExecutor,
  artboardHookExecutor,
  agentDocumentsExecutor,
  agentManagementExecutor,
  attachmentsExecutor,
  auvExecutor,
  a2uiExecutor,
  calculatorExecutor,
  canvasExecutor,
  withPageEditHooks(cloudSandboxExecutor),
  credsExecutor,
  groupAgentBuilderExecutor,
  groupManagementExecutor,
  goalExecutor,
  imageGenerationExecutor,
  knowledgeBaseExecutor,
  browserExecutor,
  localSystemExecutorWithGitEffects,
  memoryExecutor,
  messageExecutor,
  notebookExecutor,
  pageAgentHookExecutor,
  skillStoreExecutor,
  withPageEditHooks(skillsExecutor),
  taskExecutor,
  dashboardExecutor,
  videoGenerationExecutor,
  activatorExecutor,
  userInteractionExecutor,
  lobeAgentExecutor,
  webBrowsing,
] satisfies IBuiltinToolExecutor[];
