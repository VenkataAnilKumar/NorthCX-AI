import { describe, expect, it } from 'vitest';

import { buildNorthCXSessionEnv } from './sessionEnv';

describe('buildNorthCXSessionEnv', () => {
  it('echoes the conversation ids the child process can attribute its output to', () => {
    expect(
      buildNorthCXSessionEnv({ agentId: 'agt_1', operationId: 'op_1', topicId: 'tpc_1' }),
    ).toEqual({
      NORTHCX_AGENT_ID: 'agt_1',
      NORTHCX_OPERATION_ID: 'op_1',
      NORTHCX_TOPIC_ID: 'tpc_1',
    });
  });

  it('omits an id that did not resolve rather than exporting an empty var', () => {
    // A var set to '' or 'undefined' reads as present to every consumer down the
    // chain — `lh` would stamp a report with a topic id that resolves to nothing.
    expect(
      buildNorthCXSessionEnv({ agentId: 'agt_1', operationId: null, topicId: undefined }),
    ).toEqual({ NORTHCX_AGENT_ID: 'agt_1' });
  });

  it('scopes the child to the workspace the topic lives in', () => {
    // Without it `lh` falls back to personal scope and a workspace goal reads
    // as "Goal not found".
    expect(
      buildNorthCXSessionEnv({ operationId: 'op_1', topicId: 'tpc_1', workspaceId: 'ws_1' }),
    ).toEqual({
      NORTHCX_OPERATION_ID: 'op_1',
      NORTHCX_TOPIC_ID: 'tpc_1',
      NORTHCX_WORKSPACE_ID: 'ws_1',
    });
  });

  it('is empty when the run carries no conversation at all', () => {
    expect(buildNorthCXSessionEnv({})).toEqual({});
  });
});
