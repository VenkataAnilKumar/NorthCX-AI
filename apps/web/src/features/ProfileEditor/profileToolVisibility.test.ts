import { describe, expect, it } from 'vitest';

import { getVisibleProfileToolIds } from './profileToolVisibility';

describe('getVisibleProfileToolIds', () => {
  it('excludes runtime-managed builtins and agent connectors', () => {
    const result = getVisibleProfileToolIds(
      ['northcx-web-browsing', 'agent-connector', 'workspace-plugin'],
      {
        agentConnectorIdentifiers: new Set(['agent-connector']),
        nonConfigurableBuiltinToolIdentifiers: new Set(['northcx-web-browsing']),
      },
    );

    expect(result).toEqual(['workspace-plugin']);
  });
});
