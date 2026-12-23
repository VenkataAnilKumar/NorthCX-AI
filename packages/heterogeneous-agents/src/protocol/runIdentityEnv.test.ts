import { describe, expect, it } from 'vitest';

import { stripInheritedRunIdentity } from './runIdentityEnv';

describe('stripInheritedRunIdentity', () => {
  it('drops the ancestor run identity and JWT file, keeping everything else', () => {
    const env = {
      HOME: '/home/u',
      NORTHCX_AGENT_ID: 'agt',
      NORTHCX_ASSISTANT_MESSAGE_ID: 'msg',
      NORTHCX_JWT: 'launcher-token',
      NORTHCX_JWT_FILE: '/tmp/ancestor/jwt',
      NORTHCX_TASK_ID: 'task',
      NORTHCX_WORKSPACE_ID: 'ws',
    };

    // The launcher overwrites NORTHCX_JWT itself; only the file pointer could outrank it.
    expect(stripInheritedRunIdentity(env)).toEqual({
      HOME: '/home/u',
      NORTHCX_JWT: 'launcher-token',
    });
    expect(env.NORTHCX_JWT_FILE).toBe('/tmp/ancestor/jwt');
  });
});
