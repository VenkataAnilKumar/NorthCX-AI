import { UserInteractionExecutionRuntime } from '@northcx/builtin-tool-user-interaction/executionRuntime';
import { UserInteractionExecutor } from '@northcx/builtin-tool-user-interaction/executor';

const runtime = new UserInteractionExecutionRuntime();

export const userInteractionExecutor = new UserInteractionExecutor(runtime);
