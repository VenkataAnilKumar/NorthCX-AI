import { describe, expect, it } from 'vitest';

import { buildToolSet, toolName } from '../shareGate/testUtils';
import { applyEvalGateToToolSet } from './toolSet';

describe('applyEvalGateToToolSet', () => {
  it('drops every tool the case did not declare, from every structure', () => {
    const toolSet = buildToolSet([
      { apis: [{ name: 'search' }], identifier: 'notion', type: 'mcp' },
      { apis: [{ name: 'gmail_search_emails' }], identifier: 'gmail', type: 'mcp' },
      { apis: [{ name: 'runCommand' }], identifier: 'northcx-local-system' },
      { apis: [{ name: 'activateTools' }], identifier: 'northcx-activator' },
    ]);

    applyEvalGateToToolSet(toolSet, ['notion', 'northcx-activator']);

    expect(Object.keys(toolSet.manifestMap).sort()).toEqual(['northcx-activator', 'notion']);
    expect(Object.keys(toolSet.executorMap).sort()).toEqual(['northcx-activator', 'notion']);
    expect(Object.keys(toolSet.sourceMap).sort()).toEqual(['northcx-activator', 'notion']);
    expect(toolSet.enabledToolIds.sort()).toEqual(['northcx-activator', 'notion']);
    expect(toolSet.activatableToolIds.sort()).toEqual(['northcx-activator', 'notion']);
    const names = (toolSet.tools ?? []).map((tool: any) => tool.function?.name ?? tool.name);
    expect(names).toContain(toolName('notion', 'search', 'mcp'));
    expect(names).not.toContain(toolName('gmail', 'gmail_search_emails', 'mcp'));
    expect(names).not.toContain(toolName('northcx-local-system', 'runCommand'));
  });

  it('leaves a tool set alone when everything in it is allowed', () => {
    const toolSet = buildToolSet([
      { apis: [{ name: 'search' }], identifier: 'notion', type: 'mcp' },
    ]);
    const before = JSON.stringify(toolSet);

    applyEvalGateToToolSet(toolSet, ['notion', 'northcx-activator']);

    expect(JSON.stringify(toolSet)).toBe(before);
  });

  it('empties the set when the case declares no tools at all', () => {
    const toolSet = buildToolSet([
      { apis: [{ name: 'search' }], identifier: 'notion', type: 'mcp' },
    ]);

    applyEvalGateToToolSet(toolSet, []);

    expect(toolSet.manifestMap).toEqual({});
    expect(toolSet.tools).toEqual([]);
  });
});
