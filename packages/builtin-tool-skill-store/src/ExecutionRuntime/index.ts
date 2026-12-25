import type { BuiltinServerRuntimeOutput } from '@northcx/types';

import type { ImportSkillParams } from '../types';

export interface SkillImportServiceResult {
  skill: { description?: string | null; id: string; name: string };
  status: 'created' | 'updated' | 'unchanged';
}

export interface SkillStoreRuntimeService {
  importFromGitHub: (gitUrl: string) => Promise<SkillImportServiceResult>;
  importFromUrl: (url: string) => Promise<SkillImportServiceResult>;
  importFromZipUrl: (url: string) => Promise<SkillImportServiceResult>;
  onSkillImported?: () => Promise<void>;
}

export interface SkillStoreExecutionRuntimeOptions {
  service: SkillStoreRuntimeService;
}

export class SkillStoreExecutionRuntime {
  private service: SkillStoreRuntimeService;

  constructor(options: SkillStoreExecutionRuntimeOptions) {
    this.service = options.service;
  }

  /**
   * Notify the host that a skill was imported so it can refresh client state
   * (e.g. the agent skills list). Invoked from the executor's `onAfterCall`
   * lifecycle hook, which fires on `tool_end` regardless of whether the import
   * actually ran client- or server-side — covering the server-runtime path the
   * inline service callback can't reach.
   */
  notifyImported(): Promise<void> {
    return this.service.onSkillImported?.() ?? Promise.resolve();
  }

  async importSkill(args: ImportSkillParams): Promise<BuiltinServerRuntimeOutput> {
    const { url, type } = args;

    // Determine import method based on URL and type
    let isGitHub = false;
    try {
      const hostname = new URL(url).hostname;
      isGitHub = hostname === 'github.com' || hostname.endsWith('.github.com');
    } catch {
      // invalid URL — fall through to importFromUrl
    }

    try {
      let result: SkillImportServiceResult;

      if (isGitHub && type === 'url') {
        result = await this.service.importFromGitHub(url);
      } else if (type === 'zip') {
        result = await this.service.importFromZipUrl(url);
      } else {
        result = await this.service.importFromUrl(url);
      }

      // Refresh the skills list for the direct/local client invoke path
      // (`invokeBuiltinTool`), which never dispatches the executor's
      // `onAfterCall`. The gateway path covers itself via `onAfterCall` and
      // routes import through the server runtime, so this never double-fires.
      await this.service.onSkillImported?.();

      const description = result.skill.description?.trim() || undefined;
      return {
        content: description
          ? `Skill "${result.skill.name}" ${result.status} successfully.\nDescription: ${description}`
          : `Skill "${result.skill.name}" ${result.status} successfully.`,
        state: {
          ...(description && { description }),
          name: result.skill.name,
          skillId: result.skill.id,
          status: result.status,
          success: true,
        },
        success: true,
      };
    } catch (e) {
      return {
        content: `Failed to import skill: ${(e as Error).message}`,
        success: false,
      };
    }
  }
}
