import { describe, expect, it } from 'vitest';

import chat from './chat';
import error from './error';
import modelProvider from './modelProvider';
import plugin from './plugin';
import setting from './setting';

const namespaces: Record<string, Record<string, string>> = {
  chat,
  error,
  modelProvider,
  plugin,
  setting,
};

// "Skill" names Agent Skills (SKILL.md) only. Calling a function is a tool call,
// and an MCP server or plugin that provides tools is a connector.
const toolKeys = [
  'chat:task.metrics.toolCallsShort',
  'chat:task.activity.calling',
  'chat:task.activity.gotResult',
  'chat:tool.intervention.rejectedWithReason',
  'chat:tool.intervention.toolAbort',
  'chat:tool.intervention.toolRejected',
  'chat:toolAuth.title',
  'chat:toolAuth.hint',
  'error:response.PluginApiParamsError',
  'error:response.PluginFailToTransformArguments',
  'modelProvider:providerModels.item.modelConfig.functionCall.title',
  'plugin:debug.tool_call',
  'plugin:inspector.orphanedToolCall',
  'plugin:loading.content',
  'setting:llm.customModelCards.modelConfig.functionCall.title',
];

const connectorKeys = [
  'error:response.PluginManifestNotFound',
  'plugin:builtins.northcx-agent-builder.apiName.installPlugin',
  'plugin:mcpInstall.INSTALLING_PLUGIN',
  'plugin:protocolInstall.custom.title',
  'setting:settingAgent.tools.type.plugin',
  'setting:tab.addCustomMcp',
];

const resolve = (id: string) => {
  const [ns, key] = id.split(/:(.*)/s);
  return namespaces[ns][key];
};

describe('tool and connector terminology', () => {
  it.each(toolKeys)('calls %s a tool, not a skill', (id) => {
    const copy = resolve(id);

    expect(copy).not.toMatch(/skill/i);
  });

  it.each(connectorKeys)('calls %s a connector, not a skill', (id) => {
    const copy = resolve(id);

    expect(copy).not.toMatch(/skill/i);
    expect(copy).toMatch(/connector/i);
  });
});
