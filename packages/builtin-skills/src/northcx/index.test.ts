import { describe, expect, it } from 'vitest';

import { NorthCXSkill } from './index';

const referencedPaths = (text: string) =>
  [...new Set(text.match(/references\/[\w/-]+/g) ?? [])].map((path) => path.replace(/\/$/, ''));

describe('NorthCXSkill', () => {
  it('registers every reference the guide points to', () => {
    const resources = Object.keys(NorthCXSkill.resources ?? {});
    const contents = [
      NorthCXSkill.content,
      ...Object.values(NorthCXSkill.resources ?? {}).map((r) => r.content),
    ];

    for (const path of contents.flatMap((text) => referencedPaths(text ?? ''))) {
      expect(resources, `${path} is referenced but not registered`).toContain(path);
    }
  });

  it('activates for MCP connector requests and documents them', () => {
    expect(NorthCXSkill.description).toContain('MCP servers / connectors');
    expect(NorthCXSkill.content).toContain('references/connector');
  });

  it('provides task commands as a platform reference', () => {
    expect(NorthCXSkill.content).toContain('references/task');
    expect(NorthCXSkill.resources?.['references/task']?.content).toContain('lh task complete <id>');
  });

  it('documents workspace scope in the guide', () => {
    expect(NorthCXSkill.content).toContain('`lh workspace`');
    expect(NorthCXSkill.content).toContain('references/workspace');
  });
});
