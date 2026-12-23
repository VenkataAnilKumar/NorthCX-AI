import path from 'node:path';

import { BRANDING_CLI_PACKAGE } from '@northcx/business-const';

import type { AgentPromptInput } from '../../../protocol';
import {
  NORTHCX_CLI_SKILL_NAME,
  omitNorthCXCliGuide,
  resolveNorthCXCliPluginDir,
} from '../../../spawn/northcxHubCliPlugin';
import { toPiRpcPrompt } from './agentHandle';

export interface PreparePiRpcInputOptions {
  args: string[];
  cacheDir?: string;
  northcxHubContext: boolean;
}

/** Prepare both launch arguments and prompt before either host flattens away context tags. */
export const preparePiRpcInput = async (
  input: AgentPromptInput,
  options: PreparePiRpcInputOptions,
) => {
  let args = options.args;
  let prompt = input;

  if (BRANDING_CLI_PACKAGE && options.northcxHubContext) {
    // Reuse the private, content-addressed portable SKILL.md. Pi loads only
    // that file, not the accompanying Claude Code plugin manifest.
    const pluginDir = await resolveNorthCXCliPluginDir();
    if (!pluginDir) {
      throw new Error(
        'Cannot prepare the NorthCX skill for Pi. Check access to the temporary and user cache directories, then retry.',
      );
    }
    const skillPath = path.join(pluginDir, 'skills', NORTHCX_CLI_SKILL_NAME, 'SKILL.md');
    // Explicit skills also load with --no-skills, including on resume. The
    // content-addressed path must stay in the desktop pool's spawn fingerprint.
    args = ['--skill', skillPath, ...args];
    prompt = omitNorthCXCliGuide(input);
  }

  return { args, prompt: await toPiRpcPrompt(prompt, options) };
};
