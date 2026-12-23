import { describe, expect, it } from 'vitest';

import { preparePiRpcInput } from './adapters/pi/rpc/prepareInput';
import { buildHeterogeneousPrompt } from './protocol';
import { prepareClaudeCodeNorthCXCli } from './spawn/northcxHubCliPlugin';

describe('without a command-line tool (`BRANDING_CLI_PACKAGE` empty)', () => {
  it('says nothing about it in a new session', () => {
    expect(buildHeterogeneousPrompt({ isNewSession: true, prompt: 'hello' })).toEqual([
      { text: 'hello', type: 'text' },
    ]);
  });

  it('loads no skill for Claude Code, new or resumed', async () => {
    for (const resumed of [false, true]) {
      expect(await prepareClaudeCodeNorthCXCli('hello', [], { resumed, version: '3.0.0' })).toEqual(
        {
          args: [],
          prompt: 'hello',
        },
      );
    }
  });

  it('loads no skill for Pi', async () => {
    const { args } = await preparePiRpcInput('hello', { args: ['--x'], northcxHubContext: true });

    expect(args).toEqual(['--x']);
  });
});
