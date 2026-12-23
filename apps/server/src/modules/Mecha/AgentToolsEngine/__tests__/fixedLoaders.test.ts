// @vitest-environment node
import { getUserDisabledToolIds } from '@northcx/builtin-tools';
import { expect, it } from 'vitest';

import { createServerAgentToolsEngine } from '../index';

it('preserves fixed loaders despite legacy user preferences, but honors optional tool disables', () => {
  const disabled = ['builtin-skills', 'northcx-activator', 'northcx-skill-store'].map(
    (identifier) => ({
      identifier,
      mode: 'disabled' as const,
    }),
  );
  const engine = createServerAgentToolsEngine(
    { installedPlugins: [], isModelSupportToolUse: () => true },
    {
      agentConfig: { plugins: [] },
      disabledPluginIds: getUserDisabledToolIds(disabled),
      model: 'deepseek-chat',
      provider: 'deepseek',
    },
  );
  const { enabledToolIds } = engine.generateToolsDetailed({
    model: 'deepseek-chat',
    provider: 'deepseek',
    toolIds: [],
  });
  expect(enabledToolIds).toContain('builtin-skills');
  expect(enabledToolIds).toContain('northcx-activator');
  expect(engine.getAvailablePlugins()).not.toContain('northcx-skill-store');
  expect(getUserDisabledToolIds(disabled, { toolMode: 'custom' })).toContain('builtin-skills');
});
