import {
  BaseExecutor,
  type BuiltinToolContext,
  type BuiltinToolResult,
  type ToolAfterCallContext,
} from '@northcx/types';

import type { SkillStoreExecutionRuntime } from '../ExecutionRuntime';
import { type ImportSkillParams, SkillStoreApiName, SkillStoreIdentifier } from '../types';

class SkillStoreExecutor extends BaseExecutor<typeof SkillStoreApiName> {
  readonly identifier = SkillStoreIdentifier;
  protected readonly apiEnum = SkillStoreApiName;

  private runtime: SkillStoreExecutionRuntime;

  constructor(runtime: SkillStoreExecutionRuntime) {
    super();
    this.runtime = runtime;
  }

  // Refresh the client skills list after a successful import. Lives here rather
  // than inline in the runtime so it fires on `tool_end` regardless of whether
  // the import ran client- or server-side — the server-runtime path never
  // touches the client store otherwise.
  onAfterCall = async ({ apiName, result }: ToolAfterCallContext): Promise<void> => {
    if (apiName !== SkillStoreApiName.importSkill || !result.success) return;
    await this.runtime.notifyImported();
  };

  importSkill = async (
    params: ImportSkillParams,
    ctx: BuiltinToolContext,
  ): Promise<BuiltinToolResult> => {
    try {
      if (ctx.signal?.aborted) {
        return { stop: true, success: false };
      }

      const result = await this.runtime.importSkill(params);

      if (result.success) {
        return { content: result.content, state: result.state, success: true };
      }

      return {
        content: result.content,
        error: { message: result.content, type: 'PluginServerError' },
        success: false,
      };
    } catch (e) {
      const err = e as Error;
      return {
        error: { body: e, message: err.message, type: 'PluginServerError' },
        success: false,
      };
    }
  };
}

export { SkillStoreExecutor };
