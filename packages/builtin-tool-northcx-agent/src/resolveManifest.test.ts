import { describe, expect, it } from 'vitest';

import { NorthCXAgentManifest } from './manifest';
import { resolveNorthCXAgentManifest } from './resolveManifest';
import { systemPromptWithoutSubAgent } from './systemRole';
import { NorthCXAgentApiName } from './types';

const apiNames = (manifest: { api: { name: string }[] }) => manifest.api.map((a) => a.name);

describe('resolveNorthCXAgentManifest', () => {
  it('returns the full static manifest in a normal (main, non-sub-agent) turn', () => {
    const result = resolveNorthCXAgentManifest({ scope: 'main' });

    // identical reference — no trimming, no clone
    expect(result).toBe(NorthCXAgentManifest);
    expect(apiNames(result!)).toContain(NorthCXAgentApiName.callSubAgent);
    // full prompt still describes sub-agent dispatch
    expect(result!.systemRole).toContain('callSubAgent');
  });

  it('returns the full manifest when no context signals are set', () => {
    expect(resolveNorthCXAgentManifest({})).toBe(NorthCXAgentManifest);
  });

  it.each(['group', 'group_agent'])(
    'hides callSubAgent in both api and systemRole (keeping plan/todo/visual) in scope %s',
    (scope) => {
      const result = resolveNorthCXAgentManifest({ scope })!;

      const names = apiNames(result);
      expect(names).not.toContain(NorthCXAgentApiName.callSubAgent);
      expect(names).not.toContain(NorthCXAgentApiName.cancelSubAgent);
      // the rest of northcx-agent stays available
      expect(names).toContain(NorthCXAgentApiName.createPlan);
      expect(names).toContain(NorthCXAgentApiName.createTodos);
      expect(names).toContain(NorthCXAgentApiName.analyzeMedia);
      // exactly the two sub-agent APIs removed
      expect(names).toHaveLength(NorthCXAgentManifest.api.length - 2);

      // systemRole is rewritten so the prompt no longer mentions the hidden tool
      expect(result.systemRole).toBe(systemPromptWithoutSubAgent);
      expect(result.systemRole).not.toContain('callSubAgent');
      expect(result.systemRole).not.toContain('sub_agents');
      // plan/todo guidance survives in the rewritten prompt
      expect(result.systemRole).toContain('plan_and_todos');

      // non-api fields preserved
      expect(result.identifier).toBe(NorthCXAgentManifest.identifier);
    },
  );

  it('hides callSubAgent (api + systemRole) inside a sub-agent run regardless of scope', () => {
    const result = resolveNorthCXAgentManifest({ isSubAgent: true, scope: 'main' })!;

    expect(apiNames(result)).not.toContain(NorthCXAgentApiName.callSubAgent);
    expect(apiNames(result)).not.toContain(NorthCXAgentApiName.cancelSubAgent);
    expect(apiNames(result)).toContain(NorthCXAgentApiName.createPlan);
    expect(result.systemRole).not.toContain('callSubAgent');
    expect(result.systemRole).not.toContain('cancelSubAgent');
  });

  it('does not mutate the original static manifest', () => {
    const before = NorthCXAgentManifest.api.length;
    resolveNorthCXAgentManifest({ scope: 'group' });
    expect(NorthCXAgentManifest.api).toHaveLength(before);
    // the full manifest's systemRole still describes sub-agent dispatch
    expect(NorthCXAgentManifest.systemRole).toContain('callSubAgent');
  });
});
