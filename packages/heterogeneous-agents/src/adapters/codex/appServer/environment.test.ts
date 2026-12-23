import { describe, expect, it } from 'vitest';

import { getCodexProcessEnv, pickCodexRunProvenance, withCodexThreadEnv } from './environment';

describe('Codex thread environment', () => {
  it('picks only run provenance from a launch environment', () => {
    expect(
      pickCodexRunProvenance({
        CODEX_HOME: '/codex',
        NORTHCX_JWT: 'test-token',
        NORTHCX_OPERATION_ID: 'op',
        NORTHCX_TOPIC_ID: 'topic',
      } as unknown as NodeJS.ProcessEnv),
    ).toEqual({
      NORTHCX_AGENT_ID: undefined,
      NORTHCX_OPERATION_ID: 'op',
      NORTHCX_TOPIC_ID: 'topic',
      NORTHCX_WORKSPACE_ID: undefined,
    });
  });

  it('keeps the workspace out of the shared app-server process env', () => {
    // Runs from two workspaces must reuse one app-server; a workspace in the process env made
    // the reuse check reject the second run as a different environment.
    const launch = (workspace: string) =>
      getCodexProcessEnv({
        CODEX_HOME: '/codex',
        NORTHCX_WORKSPACE_ID: workspace,
      } as unknown as NodeJS.ProcessEnv);
    expect(launch('ws-a')).toEqual(launch('ws-b'));
    expect(launch('ws-a')).toEqual({ CODEX_HOME: '/codex' });
  });

  it('folds every shell policy override into one table carrying the run provenance', () => {
    const params = {
      config: {
        'model_reasoning_effort': 'low',
        'shell_environment_policy': {
          inherit: 'all',
          set: { EXTRA: 'kept', NORTHCX_OPERATION_ID: 'old' },
        },
        'shell_environment_policy.set': { ANOTHER: 'kept', NORTHCX_TOPIC_ID: 'old' },
        'shell_environment_policy.set.NORTHCX_OPERATION_ID': 'old',
        'shell_environment_policy.exclude': ['SECRET_*'],
      },
      cwd: '/workspace',
    };

    const result = withCodexThreadEnv(params, { NORTHCX_OPERATION_ID: 'current' });

    // One key per subtree: Codex applies overrides in hash order, so a sibling spelling could
    // otherwise replace the run's IDs.
    expect(result.config).toEqual({
      model_reasoning_effort: 'low',
      shell_environment_policy: {
        exclude: ['SECRET_*'],
        inherit: 'all',
        set: {
          ANOTHER: 'kept',
          NORTHCX_AGENT_ID: '',
          NORTHCX_OPERATION_ID: 'current',
          NORTHCX_TOPIC_ID: '',
          NORTHCX_WORKSPACE_ID: '',
        },
      },
    });
    expect(params.config.shell_environment_policy.set.NORTHCX_OPERATION_ID).toBe('old');
  });
});
