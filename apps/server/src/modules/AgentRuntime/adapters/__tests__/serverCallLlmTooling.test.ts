import { type AgentState, normalizeAgentState } from '@northcx/agent-runtime';
import { NorthCXActivatorManifest } from '@northcx/builtin-tool-activator';
import { LocalSystemManifest } from '@northcx/builtin-tool-local-system';
import { describe, expect, it } from 'vitest';

import { resolveServerCallLlmTooling } from '../serverCallLlmTooling';

const buildState = (
  state: Pick<
    AgentState,
    | 'binding'
    | 'operationToolSet'
    | 'plan'
    | 'principal'
    | 'toolExecutorMap'
    | 'toolManifestMap'
    | 'toolSourceMap'
    | 'tools'
  > = {},
): AgentState => state as AgentState;

const webBrowsing = {
  api: [{ description: 'Search the web', name: 'search', parameters: {} }],
  identifier: 'northcx-web-browsing',
  meta: { title: 'Web Browsing' },
  type: 'builtin',
} as unknown as NonNullable<AgentState['toolManifestMap']>[string];
/** A tool with one API that always waits for a person and one that does not. */
const orders = {
  api: [
    {
      description: 'Refund an order',
      humanIntervention: 'always',
      name: 'refundOrder',
      parameters: {},
    },
    { description: 'Look up an order', name: 'findOrder', parameters: {} },
  ],
  identifier: 'northcx-orders',
  meta: { title: 'Orders' },
  systemRole: 'Orders guide',
  type: 'builtin',
} as unknown as NonNullable<AgentState['toolManifestMap']>[string];
const searchTool = {
  function: { name: 'northcx-web-browsing____search' },
  type: 'function',
} as unknown as NonNullable<AgentState['tools']>[number];

describe('resolveServerCallLlmTooling', () => {
  it('defers the local system functions when a device is already routed at start', () => {
    const result = resolveServerCallLlmTooling(
      { operationId: 'op-1', stepIndex: 0 },
      buildState({
        binding: { device: { id: 'device-1' } },
        plan: { execution: { deviceId: 'device-1', kind: 'device', target: 'local' } },
        operationToolSet: {
          enabledToolIds: ['northcx-activator'],
          manifestMap: { 'northcx-local-system': LocalSystemManifest },
          sourceMap: {},
          tools: [],
        },
      }),
    );
    expect(result.resolved.enabledToolIds).not.toContain('northcx-local-system');
    expect(result.toolDiscoveryConfig?.availableTools?.map((t) => t.identifier)).toEqual([
      'northcx-local-system',
    ]);
  });

  it('exposes the active device id when a device is routed for this run', () => {
    const result = resolveServerCallLlmTooling(
      { operationId: 'op-1', stepIndex: 0 },
      buildState({
        binding: { device: { id: 'device-1' } },
        plan: { execution: { deviceId: 'device-1', kind: 'device', target: 'device' } },
      }),
    );

    expect(result.activeDeviceId).toBe('device-1');
  });

  it('leaves the active device id undefined when no device is routed', () => {
    const result = resolveServerCallLlmTooling(
      { operationId: 'op-1', stepIndex: 0 },
      buildState({ plan: { execution: { kind: 'sandbox', target: 'sandbox' } } }),
    );

    expect(result.activeDeviceId).toBeUndefined();
  });

  // The state stores the tool set once, on the operation slot. This is the exit:
  // if the payload stops finding its tools here, the model loses them entirely.
  it('resolves the tools from the operation slot alone', () => {
    const result = resolveServerCallLlmTooling(
      { operationId: 'op-1', stepIndex: 0 },
      buildState({
        operationToolSet: {
          enabledToolIds: ['northcx-web-browsing'],
          executorMap: {},
          manifestMap: { 'northcx-web-browsing': webBrowsing },
          sourceMap: { 'northcx-web-browsing': 'builtin' },
          tools: [searchTool],
        },
      }),
    );

    expect(result.tools).toEqual([searchTool]);
    expect(result.resolved.enabledToolIds).toEqual(['northcx-web-browsing']);
  });

  // An operation that started before the slot existed keeps its tool set in the
  // legacy top-level mirrors; the load path lifts them and the payload is the same.
  it('still resolves the tools of a pre-slot operation', () => {
    const legacy = buildState({
      toolExecutorMap: {},
      toolManifestMap: { 'northcx-web-browsing': webBrowsing },
      toolSourceMap: { 'northcx-web-browsing': 'builtin' },
      tools: [searchTool],
    });

    expect(
      resolveServerCallLlmTooling({ operationId: 'op-1', stepIndex: 0 }, legacy).tools,
    ).toEqual([searchTool]);
    expect(
      resolveServerCallLlmTooling(
        { operationId: 'op-1', stepIndex: 0 },
        normalizeAgentState(legacy),
      ).tools,
    ).toEqual([searchTool]);
  });

  it('keeps toolDiscoveryConfig stable across mid-operation tool activations', () => {
    const ctx = { operationId: 'op-1', stepIndex: 0 };
    const state = buildState({
      operationToolSet: {
        enabledToolIds: [NorthCXActivatorManifest.identifier],
        manifestMap: {
          [NorthCXActivatorManifest.identifier]: NorthCXActivatorManifest,
          [orders.identifier]: orders,
          'northcx-web-browsing': webBrowsing,
        },
        sourceMap: {},
        tools: [],
      },
    });

    const before = resolveServerCallLlmTooling(ctx, state);
    const after = resolveServerCallLlmTooling(
      { ...ctx, stepIndex: 1 },
      {
        ...state,
        activatedStepTools: [
          {
            activatedAtStep: 0,
            id: 'northcx-web-browsing',
            manifest: webBrowsing,
            source: 'discovery',
          },
        ],
      },
    );

    expect(after.resolved.enabledToolIds).toContain('northcx-web-browsing');
    expect(after.toolDiscoveryConfig).toEqual(before.toolDiscoveryConfig);

    const forcedFinish = resolveServerCallLlmTooling(
      { ...ctx, stepIndex: 2 },
      {
        ...state,
        activatedStepTools: [
          {
            activatedAtStep: 0,
            id: 'northcx-web-browsing',
            manifest: webBrowsing,
            source: 'discovery',
          },
        ],
        forceFinish: true,
      },
    );

    expect(forcedFinish.toolDiscoveryConfig).toBeUndefined();
  });

  it('leaves the active device id undefined with no binding at all', () => {
    const result = resolveServerCallLlmTooling({ operationId: 'op-1', stepIndex: 0 }, buildState());

    expect(result.activeDeviceId).toBeUndefined();
  });

  it('keeps the shell of a deferred builtin-skills and restores its skill APIs once activated', () => {
    const api = (name: string) => ({ description: name, name, parameters: {} });
    const shellManifest = {
      api: [api('runCommand'), api('exportFile')],
      identifier: 'builtin-skills',
      meta: { title: 'Skills' },
      systemRole: 'shell only',
      type: 'builtin' as const,
    };
    const fullManifest = {
      ...shellManifest,
      api: [api('activateSkill'), ...shellManifest.api],
      systemRole: 'full',
    };
    const ctx = { operationId: 'op-1', stepIndex: 0 };
    const state = buildState({
      operationToolSet: {
        deferredManifestMap: { 'builtin-skills': fullManifest },
        enabledToolIds: [NorthCXActivatorManifest.identifier, 'builtin-skills'],
        manifestMap: {
          [NorthCXActivatorManifest.identifier]: NorthCXActivatorManifest,
          [orders.identifier]: orders,
          'builtin-skills': shellManifest,
        },
        sourceMap: { 'builtin-skills': 'builtin' },
        tools: [
          { function: { name: 'builtin-skills____runCommand' }, type: 'function' },
          { function: { name: 'builtin-skills____exportFile' }, type: 'function' },
        ] as unknown as NonNullable<AgentState['tools']>,
      },
    });

    const before = resolveServerCallLlmTooling(ctx, state);
    expect(before.tools?.map((tool) => tool.function.name)).toEqual([
      'builtin-skills____runCommand',
      'builtin-skills____exportFile',
    ]);
    expect(before.resolved.promptManifestMap['builtin-skills']).toEqual(shellManifest);
    // A deferred tool is promoted by the runtime, never offered for activation.
    expect(before.toolDiscoveryConfig?.availableTools?.map((tool) => tool.identifier)).toEqual([
      orders.identifier,
    ]);

    const after = resolveServerCallLlmTooling(
      { ...ctx, stepIndex: 1 },
      {
        ...state,
        activatedStepTools: [
          { activatedAtStep: 0, id: 'builtin-skills', manifest: fullManifest, source: 'discovery' },
        ],
      },
    );
    expect(after.resolved.promptManifestMap['builtin-skills']).toEqual(fullManifest);
    expect(after.tools?.map((tool) => tool.function.name)).toEqual([
      'builtin-skills____runCommand',
      'builtin-skills____exportFile',
      'builtin-skills____activateSkill',
    ]);
  });

  describe('runs that cannot wait for a person', () => {
    const ordersActivated = (userIntervention: AgentState['userInterventionConfig']) =>
      ({
        activatedStepTools: [
          { activatedAtStep: 0, id: orders.identifier, manifest: orders, source: 'discovery' },
        ],
        operationToolSet: {
          enabledToolIds: [NorthCXActivatorManifest.identifier],
          manifestMap: {
            [NorthCXActivatorManifest.identifier]: NorthCXActivatorManifest,
            [orders.identifier]: orders,
          },
          sourceMap: {},
          tools: [],
        },
        principal: { policy: { userIntervention } },
      }) as unknown as AgentState;

    it.each([
      { approvalMode: 'headless' as const },
      { approvalMode: 'manual' as const, unattended: true },
    ])('drops always-intervention APIs, including ones activated mid-run (%o)', (config) => {
      const result = resolveServerCallLlmTooling(
        { operationId: 'op-1', stepIndex: 1 },
        ordersActivated(config),
      );

      expect(result.tools?.map((tool) => tool.function.name)).toEqual([
        'northcx-orders____findOrder',
      ]);
      const prompt = result.resolved.promptManifestMap[orders.identifier];
      expect(prompt.api.map((api) => api.name)).toEqual(['findOrder']);
      expect(prompt.systemRole).toContain('Orders guide');
    });

    it('keeps them when a person can answer', () => {
      const result = resolveServerCallLlmTooling(
        { operationId: 'op-1', stepIndex: 1 },
        ordersActivated({ approvalMode: 'manual' }),
      );

      expect(result.tools?.map((tool) => tool.function.name)).toEqual([
        'northcx-orders____refundOrder',
        'northcx-orders____findOrder',
      ]);
    });
  });
});
