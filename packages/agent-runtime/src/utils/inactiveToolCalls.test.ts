import { describe, expect, it } from 'vitest';

import { buildInactiveToolContent, findInactiveToolIdentifier } from './inactiveToolCalls';

describe('findInactiveToolIdentifier', () => {
  const manifestMap = {
    'northcx-agent-management': { api: [{ name: 'createAgent' }] },
  };
  const offered = new Set(['northcx-activator____activateTools']);
  const none = new Set<string>();

  it('returns the identifier of a declared API on a tool that is not activated', () => {
    expect(
      findInactiveToolIdentifier(
        'northcx-agent-management____createAgent',
        manifestMap,
        offered,
        none,
      ),
    ).toBe('northcx-agent-management');
  });

  it('ignores a tool already activated in this operation', () => {
    expect(
      findInactiveToolIdentifier(
        'northcx-agent-management____createAgent',
        manifestMap,
        offered,
        new Set(['northcx-agent-management']),
      ),
    ).toBeUndefined();
  });

  it.each([
    ['a type-suffixed wire name', 'northcx-agent-management____createAgent____mcp'],
    ['a name without an API', 'northcx-agent-management'],
    ['an empty identifier', '____createAgent'],
    ['an undeclared API', 'northcx-agent-management____cloneAgent'],
    ['an identifier outside the manifest map', 'northcx-task____createTask'],
  ])('ignores %s', (_, name) => {
    expect(findInactiveToolIdentifier(name, manifestMap, offered, none)).toBeUndefined();
  });

  it('ignores every name when the activator is not offered', () => {
    expect(
      findInactiveToolIdentifier(
        'northcx-agent-management____createAgent',
        manifestMap,
        new Set(),
        none,
      ),
    ).toBeUndefined();
  });
});

describe('buildInactiveToolContent', () => {
  it('names every call and deduplicates the identifiers to activate', () => {
    expect(
      buildInactiveToolContent(
        ['northcx-agent-management____createAgent', 'northcx-agent-management____callAgent'],
        ['northcx-agent-management', 'northcx-agent-management'],
      ),
    ).toBe(
      'Tool call rejected: northcx-agent-management____createAgent, northcx-agent-management____callAgent are not activated in this run. Call northcx-activator____activateTools with identifiers ["northcx-agent-management"] first, then call it again.',
    );
  });
});
