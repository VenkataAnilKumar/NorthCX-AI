import { AuvManifest } from '@northcx/builtin-tool-auv';
import { groupSupervisorToolIds } from '@northcx/builtin-tools';
import { describe, expect, it } from 'vitest';

import { filterAllowedBuiltinTools } from './deviceTools';
import { resolveToolRules } from './resolveToolRules';
import type { ToolRuleRequest } from './types';

const request = (overrides: Partial<ToolRuleRequest> = {}): ToolRuleRequest => ({
  agent: { chatConfig: {}, plugins: ['my-plugin'] },
  executionTarget: 'sandbox',
  localExecutionReady: false,
  model: { canUseFC: true },
  ...overrides,
});

describe('resolveToolRules', () => {
  it('normalizes legacy chat config to agent mode while preserving custom mode, never deriving mode from the model', () => {
    expect(resolveToolRules(request()).toolMode).toBe('agent');
    expect(
      resolveToolRules(request({ agent: { chatConfig: { enableAgentMode: false }, plugins: [] } }))
        .toolMode,
    ).toBe('agent');
    expect(
      resolveToolRules(request({ agent: { chatConfig: { toolMode: 'custom' }, plugins: [] } }))
        .toolMode,
    ).toBe('custom');
    // A model without function calling keeps the stored mode; the tools
    // engine marks the tools incompatible instead.
    expect(resolveToolRules(request({ model: { canUseFC: false } })).toolMode).toBe('agent');
  });

  it('enables only the attachments tool when an oversized file is previewed', () => {
    expect(resolveToolRules(request()).rules['northcx-attachments']).toBe(false);

    const { rules } = resolveToolRules(request({ hasOversizedFiles: true }));
    expect(rules['northcx-attachments']).toBe(true);
    expect(rules['northcx-knowledge-base']).toBe(false);

    const chatMode = resolveToolRules(
      request({ agent: { chatConfig: { enableAgentMode: false } }, hasOversizedFiles: true }),
    );
    expect(chatMode.rules['northcx-attachments']).toBe(true);
  });

  it('normalizes legacy enableAgentMode=false to agent mode with activator and pinned tools', () => {
    const resolved = resolveToolRules(
      request({
        agent: { chatConfig: { enableAgentMode: false }, plugins: ['my-plugin'] },
        hasEnabledKnowledgeBases: true,
      }),
    );
    expect(resolved.allowExplicitActivation).toBe(true);
    expect(resolved.rules['my-plugin']).toBe(true);
    expect(resolved.rules['northcx-activator']).toBe(true);
    expect(resolved.rules['northcx-knowledge-base']).toBe(true);
    expect(resolved.rules['northcx-web-browsing']).toBe(true);
  });

  it('custom mode is exactly the pinned plugins', () => {
    const resolved = resolveToolRules(
      request({ agent: { chatConfig: { toolMode: 'custom' }, plugins: ['a', 'b'] } }),
    );
    expect(resolved.rules).toEqual({ a: true, b: true });
    expect(resolved.defaultToolIds).toEqual(['a', 'b']);
    expect(resolved.allowExplicitActivation).toBe(false);
  });

  it('agent mode enables pinned, runtime and always-on tools and opens the activator', () => {
    const resolved = resolveToolRules(
      request({ isGroupSupervisor: true, runtimePluginIds: ['scope-plugin'] }),
    );
    expect(resolved.allowExplicitActivation).toBe(true);
    expect(resolved.rules['my-plugin']).toBe(true);
    expect(resolved.rules['scope-plugin']).toBe(true);
    expect(resolved.rules['northcx-activator']).toBe(true);
    expect(resolved.rules['northcx-agent']).toBeUndefined();
    expect(resolved.rules['northcx-skill-store']).toBeUndefined();
    for (const id of groupSupervisorToolIds) {
      expect(resolved.rules[id]).toBe(true);
      expect(resolved.defaultToolIds).toContain(id);
    }
  });

  it('walls off pinned group orchestration tools unless the run is the verified supervisor', () => {
    const pinned = { chatConfig: {}, plugins: [...groupSupervisorToolIds] };

    const denied = resolveToolRules(request({ agent: pinned, isGroupSupervisor: false }));
    for (const id of groupSupervisorToolIds) {
      expect(denied.excludedIdentifiers.has(id)).toBe(true);
      expect(denied.defaultToolIds).not.toContain(id);
    }

    for (const isGroupSupervisor of [true, undefined]) {
      const kept = resolveToolRules(request({ agent: pinned, isGroupSupervisor }));
      for (const id of groupSupervisorToolIds) {
        expect(kept.excludedIdentifiers.has(id)).toBe(false);
        expect(kept.rules[id]).toBe(true);
      }
    }
  });

  it('offers image generation only when pinned on a tool-calling model without native output', () => {
    const pinned = {
      chatConfig: { enableAgentMode: false },
      plugins: ['northcx-image-generation'],
    };
    expect(resolveToolRules(request({ agent: pinned })).rules['northcx-image-generation']).toBe(
      true,
    );
    expect(
      resolveToolRules(request({ agent: pinned, model: { canUseFC: true, hasImageOutput: true } }))
        .rules['northcx-image-generation'],
    ).toBe(false);
    expect(
      resolveToolRules(request({ agent: pinned, model: { canUseFC: false } })).rules[
        'northcx-image-generation'
      ],
    ).toBe(false);
  });

  it('lets an agent with no bound knowledge base activate the tool to create one', () => {
    const unbound = resolveToolRules(request());
    // Not injected by default, but left in the discovery pool for the activator.
    expect(unbound.rules['northcx-knowledge-base']).toBe(false);
    expect(unbound.defaultToolIds).toContain('northcx-knowledge-base');
    expect(unbound.excludedIdentifiers.has('northcx-knowledge-base')).toBe(false);
    expect(unbound.allowExplicitActivation).toBe(true);
    // Other runtime-managed tools keep their walls.
    expect(unbound.excludedIdentifiers.has('northcx-user-memory')).toBe(true);

    expect(
      resolveToolRules(request({ hasEnabledKnowledgeBases: true })).rules['northcx-knowledge-base'],
    ).toBe(true);
    // A user's explicit disable still wins.
    const disabled = resolveToolRules(request({ disabledPluginIds: ['northcx-knowledge-base'] }));
    expect(disabled.excludedIdentifiers.has('northcx-knowledge-base')).toBe(true);
  });

  it('gates the sandbox, local and device tools on the execution target', () => {
    const sandbox = resolveToolRules(request({ executionTarget: 'sandbox' }));
    expect(sandbox.rules['northcx-cloud-sandbox']).toBe(true);
    expect(sandbox.rules['northcx-local-system']).toBe(false);

    const auto = resolveToolRules(request({ executionTarget: 'auto' }));
    expect(auto.rules['northcx-cloud-sandbox']).toBe(true);

    const localNotReady = resolveToolRules(request({ executionTarget: 'local' }));
    expect(localNotReady.rules['northcx-local-system']).toBe(false);
    expect(localNotReady.rules['northcx-browser']).toBe(false);

    const localReady = resolveToolRules(
      request({ executionTarget: 'local', localExecutionReady: true }),
    );
    expect(localReady.rules['northcx-local-system']).toBe(true);
    expect(localReady.rules['northcx-browser']).toBe(true);
    expect(localReady.rules['northcx-cloud-sandbox']).toBe(false);

    const disabledLocal = resolveToolRules(
      request({ disableLocalSystem: true, executionTarget: 'local', localExecutionReady: true }),
    );
    expect(disabledLocal.rules['northcx-local-system']).toBe(false);
  });

  it('offers the device picker only behind a gateway while a device decision remains', () => {
    // A persisted `device` target on a server without a gateway: the policy
    // allows a device, but nothing could dispatch to one.
    const noGateway = resolveToolRules(
      request({
        deviceAccess: { canUseDevice: true, deviceLocked: false },
        executionTarget: 'device',
      }),
    );
    expect(noGateway.rules['northcx-remote-device']).toBe(false);
    expect(noGateway.excludedIdentifiers.has('northcx-remote-device')).toBe(true);

    const open = resolveToolRules(
      request({
        device: { supportedTools: [AuvManifest.identifier] },
        deviceAccess: { canUseDevice: true, deviceLocked: false },
        executionTarget: 'device',
      }),
    );
    expect(open.rules['northcx-remote-device']).toBe(true);

    const locked = resolveToolRules(
      request({
        device: { supportedTools: [AuvManifest.identifier] },
        deviceAccess: { canUseDevice: true, deviceLocked: true },
        executionTarget: 'device',
      }),
    );
    expect(locked.rules['northcx-remote-device']).toBe(false);
    expect(locked.excludedIdentifiers.has('northcx-remote-device')).toBe(true);
    expect(locked.excludedIdentifiers.has('northcx-local-system')).toBe(false);
  });

  it('walls every device tool off for a run whose policy denies devices, gateway or not', () => {
    const denied = resolveToolRules(
      request({
        deviceAccess: { canUseDevice: false, deviceLocked: false },
        disabledPluginIds: ['my-plugin'],
        executionTarget: 'none',
      }),
    );
    expect([...denied.excludedIdentifiers]).toEqual(
      expect.arrayContaining([
        'my-plugin',
        'northcx-mcp-events',
        'northcx-local-system',
        'northcx-remote-device',
        'northcx-browser',
        AuvManifest.identifier,
      ]),
    );
    // Computer Use also disappears when the routed device does not support it.
    const unsupported = resolveToolRules(
      request({
        device: {},
        deviceAccess: { canUseDevice: true, deviceLocked: false },
        executionTarget: 'local',
      }),
    );
    expect(unsupported.excludedIdentifiers.has(AuvManifest.identifier)).toBe(true);
  });

  it('enables the message tool in bot conversations and search per the decision', () => {
    const bot = resolveToolRules(
      request({ isBotConversation: true, useApplicationBuiltinSearchTool: false }),
    );
    expect(bot.rules['northcx-message']).toBe(true);
    expect(bot.rules['northcx-web-browsing']).toBe(false);
    const off = resolveToolRules(request({ agent: { chatConfig: { searchMode: 'off' } } }));
    expect(off.rules['northcx-web-browsing']).toBe(false);
  });
});

describe('filterAllowedBuiltinTools', () => {
  const tools = [
    { identifier: 'northcx-local-system' },
    { identifier: 'northcx-remote-device' },
    { identifier: AuvManifest.identifier },
    { identifier: 'northcx-web-browsing' },
  ];
  it('keeps non-device tools and drops device tools per the walls', () => {
    const ids = (params: Parameters<typeof filterAllowedBuiltinTools>[1]) =>
      filterAllowedBuiltinTools(tools, params).map((t) => t.identifier);
    expect(ids({ canUseDevice: false, deviceLocked: false })).toEqual(['northcx-web-browsing']);
    expect(ids({ canUseDevice: true, deviceLocked: true })).toEqual([
      'northcx-local-system',
      AuvManifest.identifier,
      'northcx-web-browsing',
    ]);
    expect(ids({ canUseDevice: true, deviceLocked: false, supportedDeviceTools: [] })).toEqual([
      'northcx-local-system',
      'northcx-remote-device',
      'northcx-web-browsing',
    ]);
    expect(ids({ canUseDevice: true, deviceLocked: false, disableLocalSystem: true })).toEqual([
      'northcx-remote-device',
      'northcx-web-browsing',
    ]);
  });
});
