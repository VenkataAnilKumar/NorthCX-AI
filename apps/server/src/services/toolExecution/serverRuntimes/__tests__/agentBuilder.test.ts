import { beforeEach, describe, expect, it, vi } from 'vitest';

import { agentBuilderRuntime } from '../agentBuilder';

const {
  mockGetResourceConfigAccess,
  mockCreatePlugin,
  mockFindById,
  mockQueryPlugins,
  mockResolveConnectors,
  mockUpdatePlugin,
  mockExistsById,
  mockGetAgentConfigById,
  mockGetAiProviderList,
  mockGetAiProviderModelList,
  mockGetHiddenBuiltinModelsForUser,
  mockUpdateAgent,
  mockServiceUpdateConfig,
  mockUpdateConfig,
} = vi.hoisted(() => ({
  mockGetResourceConfigAccess: vi.fn(),
  mockCreatePlugin: vi.fn(),
  mockFindById: vi.fn(),
  mockQueryPlugins: vi.fn(),
  mockResolveConnectors: vi.fn(),
  mockUpdatePlugin: vi.fn(),
  mockExistsById: vi.fn(),
  mockGetAgentConfigById: vi.fn(),
  mockGetAiProviderList: vi.fn(),
  mockGetAiProviderModelList: vi.fn(),
  mockGetHiddenBuiltinModelsForUser: vi.fn(),
  mockUpdateAgent: vi.fn(),
  mockServiceUpdateConfig: vi.fn(),
  mockUpdateConfig: vi.fn(),
}));

vi.mock('@/business/server/aiProvider', () => ({
  getHiddenBuiltinModelsForUser: mockGetHiddenBuiltinModelsForUser,
  getModelRedirects: vi.fn(async () => ({})),
}));

vi.mock('@/server/services/agent', () => ({
  AgentService: vi.fn(function () {
    return { updateAgentConfig: mockServiceUpdateConfig };
  }),
}));

vi.mock('@/database/models/agent', () => ({
  AgentModel: vi.fn(function () {
    return {
      existsById: mockExistsById,
      getAgentConfigById: mockGetAgentConfigById,
      update: mockUpdateAgent,
      updateConfig: mockUpdateConfig,
    };
  }),
}));

vi.mock('@/server/routers/lambda/_helpers/resourceConfigGuard', () => ({
  getResourceConfigAccess: mockGetResourceConfigAccess,
}));

vi.mock('@/database/models/plugin', () => ({
  PluginModel: vi.fn(function () {
    return {
      create: mockCreatePlugin,
      findById: mockFindById,
      query: mockQueryPlugins,
      update: mockUpdatePlugin,
    };
  }),
}));

vi.mock('@/database/models/connector', () => ({
  ConnectorModel: vi.fn(function () {
    return { queryAvailableForAgent: mockResolveConnectors, resolveAll: mockResolveConnectors };
  }),
}));

vi.mock('@/database/repositories/aiInfra', () => ({
  AiInfraRepos: vi.fn(function () {
    return {
      getAiProviderList: mockGetAiProviderList,
      getAiProviderModelList: mockGetAiProviderModelList,
    };
  }),
}));

const createRuntime = () =>
  agentBuilderRuntime.factory({
    editingAgentId: 'agent-1',
    serverDB: {} as never,
    toolManifestMap: {},
    userId: 'user-1',
  });

const createWorkspaceRuntime = () =>
  agentBuilderRuntime.factory({
    editingAgentId: 'agent-1',
    serverDB: {} as never,
    toolManifestMap: {},
    userId: 'user-1',
    workspaceId: 'workspace-1',
  });

describe('agentBuilderRuntime', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockExistsById.mockResolvedValue(true);
    mockGetResourceConfigAccess.mockResolvedValue('full');
    mockServiceUpdateConfig.mockImplementation((...args) => mockUpdateConfig(...args));
    mockGetHiddenBuiltinModelsForUser.mockResolvedValue(undefined);
    mockResolveConnectors.mockResolvedValue([]);
    mockQueryPlugins.mockResolvedValue([]);
    mockFindById.mockResolvedValue(undefined);
  });

  it('does not persist a model change rejected by the shared-agent policy', async () => {
    mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', provider: 'northcx' });
    mockServiceUpdateConfig.mockRejectedValueOnce(new Error('Shared agent provider is restricted'));
    const result = await createRuntime().updateConfig(
      { config: { model: 'gpt-4o', provider: 'openai' } },
      { editingAgentId: 'agent-1', toolManifestMap: {} },
    );
    expect(result.success).toBe(false);
    expect(result.content).toContain('Shared agent provider is restricted');
    expect(mockUpdateConfig).not.toHaveBeenCalled();
  });

  describe('getAvailableModels', () => {
    it('does not query or expose models when access cannot be resolved', async () => {
      mockGetAiProviderList.mockResolvedValue([{ enabled: true, id: 'northcx', name: 'NorthCX' }]);

      const result = await createRuntime().getAvailableModels({});

      expect(result).toMatchObject({
        state: { providers: [] },
        success: true,
      });
      expect(mockGetAiProviderModelList).not.toHaveBeenCalled();
    });

    it('does not expose models hidden for the current user', async () => {
      mockGetAiProviderList.mockResolvedValue([{ enabled: true, id: 'northcx', name: 'NorthCX' }]);
      mockGetAiProviderModelList.mockResolvedValue([
        { displayName: 'Hidden Chat', id: 'hidden-chat' },
        { displayName: 'Visible Chat', id: 'visible-chat' },
      ]);
      mockGetHiddenBuiltinModelsForUser.mockResolvedValue([
        { id: 'hidden-chat', providerId: 'northcx' },
      ]);

      const result = await createRuntime().getAvailableModels({});

      expect(result).toMatchObject({
        state: {
          providers: [
            {
              id: 'northcx',
              models: [{ id: 'visible-chat', name: 'Visible Chat' }],
            },
          ],
        },
        success: true,
      });
    });
  });

  describe('updateConfig - togglePlugin', () => {
    it('appends a new auto entry when enabling an absent identifier', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: ['plugin-a'] });
      mockFindById.mockResolvedValue({ identifier: 'plugin-b', manifest: { api: [] } });

      const runtime = createRuntime();
      const result = await runtime.updateConfig(
        { togglePlugin: { enabled: true, pluginId: 'plugin-b' } },
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(result.success).toBe(true);
      expect(result.state).toMatchObject({ agentId: 'agent-1' });
      expect(mockUpdateConfig).toHaveBeenCalledWith('agent-1', {
        plugins: ['plugin-a', { identifier: 'plugin-b', mode: 'auto' }],
      });
    });

    it('flips an existing disabled object entry back to auto in place, without duplicating it', async () => {
      mockGetAgentConfigById.mockResolvedValue({
        id: 'agent-1',
        plugins: ['plugin-a', { identifier: 'plugin-b', mode: 'disabled' }],
      });
      mockFindById.mockResolvedValue({ identifier: 'plugin-b', manifest: { api: [] } });

      const runtime = createRuntime();
      const result = await runtime.updateConfig(
        { togglePlugin: { enabled: true, pluginId: 'plugin-b' } },
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(result.success).toBe(true);
      expect(result.state).toMatchObject({ agentId: 'agent-1' });
      expect(mockUpdateConfig).toHaveBeenCalledWith('agent-1', {
        plugins: ['plugin-a', { identifier: 'plugin-b', mode: 'auto' }],
      });
    });

    it('disabling (enabled: false) writes an explicit disabled entry so the tool stays off in Agent mode', async () => {
      mockGetAgentConfigById.mockResolvedValue({
        id: 'agent-1',
        plugins: ['plugin-a', 'plugin-b'],
      });

      const runtime = createRuntime();
      const result = await runtime.updateConfig(
        { togglePlugin: { enabled: false, pluginId: 'plugin-b' } },
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(result.success).toBe(true);
      expect(result.state).toMatchObject({ agentId: 'agent-1' });
      expect(mockUpdateConfig).toHaveBeenCalledWith('agent-1', {
        plugins: ['plugin-a', { identifier: 'plugin-b', mode: 'disabled' }],
      });
    });

    // Vent msg_3TSVUmdD8G68gRPPKH: `tg_mcp` was reported enabled while the
    // user's connector is `tg-mcp`, so the agent pinned an id that loads nothing.
    it('refuses to enable an id that resolves to nothing and suggests the near match', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: ['northcx-message'] });
      mockResolveConnectors.mockResolvedValue([
        { identifier: 'tg-mcp', isEnabled: true, status: 'connected' },
      ]);

      const runtime = createRuntime();
      const result = await runtime.updateConfig(
        {
          meta: { title: 'Telegram Analyst' },
          togglePlugin: { enabled: true, pluginId: 'tg_mcp' },
        } as never,
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(result.success).toBe(false);
      expect(result.error).toMatchObject({ type: 'PluginNotFound' });
      expect(result.content).toContain('"tg-mcp"');
      expect(mockResolveConnectors).toHaveBeenCalledWith('agent-1');
      expect(mockUpdateConfig).not.toHaveBeenCalled();
      expect(mockUpdateAgent).not.toHaveBeenCalled();
    });

    it('enables a user connector by its exact identifier', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: [] });
      mockResolveConnectors.mockResolvedValue([
        { identifier: 'tg-mcp', isEnabled: true, status: 'connected' },
      ]);

      const result = await createRuntime().updateConfig(
        { togglePlugin: { enabled: true, pluginId: 'tg-mcp' } },
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(result.success).toBe(true);
      expect(mockUpdateConfig).toHaveBeenCalledWith('agent-1', {
        plugins: [{ identifier: 'tg-mcp', mode: 'auto' }],
      });
    });

    it('refuses a connector that exists but is not connected', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: [] });
      mockResolveConnectors.mockResolvedValue([
        { identifier: 'gmail', isEnabled: true, status: 'disconnected' },
      ]);

      const result = await createRuntime().updateConfig(
        { togglePlugin: { enabled: true, pluginId: 'gmail' } },
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(result.success).toBe(false);
      expect(result.error).toMatchObject({ type: 'PluginNotConnected' });
      expect(mockUpdateConfig).not.toHaveBeenCalled();
    });

    it('refuses an official catalog integration the user never connected', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: [] });

      const result = await createRuntime().updateConfig(
        { togglePlugin: { enabled: true, pluginId: 'gmail' } },
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(result.success).toBe(false);
      expect(result.error).toMatchObject({ type: 'PluginNotConnected' });
      expect(mockUpdateConfig).not.toHaveBeenCalled();
    });

    it('still disables an id that no longer resolves, so stale entries can be turned off', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: ['tg_mcp'] });

      const result = await createRuntime().updateConfig(
        { togglePlugin: { enabled: false, pluginId: 'tg_mcp' } },
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(result.success).toBe(true);
      expect(mockUpdateConfig).toHaveBeenCalledWith('agent-1', {
        plugins: [{ identifier: 'tg_mcp', mode: 'disabled' }],
      });
    });

    it('returns the invocation target for a successful no-op', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: [] });

      const runtime = createRuntime();
      const result = await runtime.updateConfig(
        {},
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(result).toMatchObject({
        state: { agentId: 'agent-1', success: true },
        success: true,
      });
    });

    it('applies metadata nested under config instead of reporting a successful no-op', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: [] });

      const runtime = createRuntime();
      const params = {
        config: {
          meta: {
            avatar: '🤖',
            title: 'GitHub PR/Issue Manager',
          },
        },
      } as unknown as Parameters<typeof runtime.updateConfig>[0];
      const result = await runtime.updateConfig(params, {
        editingAgentId: 'agent-1',
        toolManifestMap: {},
      });

      expect(result).toMatchObject({
        state: { agentId: 'agent-1', success: true },
        success: true,
      });
      expect(mockUpdateAgent).toHaveBeenCalledWith('agent-1', {
        avatar: '🤖',
        title: 'GitHub PR/Issue Manager',
      });
      expect(mockUpdateConfig).not.toHaveBeenCalled();
    });
  });

  describe('editing target access', () => {
    const ctx = { editingAgentId: 'agent-shared', toolManifestMap: {} };

    it('does not change an agent the member may only use', async () => {
      mockGetResourceConfigAccess.mockResolvedValue('profile');
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-shared', plugins: [] });
      const runtime = createWorkspaceRuntime();

      const results = await Promise.all([
        runtime.updateConfig({ config: { model: 'gpt-4o' } }, ctx),
        runtime.updatePrompt({ prompt: 'new prompt' }, ctx),
        runtime.installPlugin({ identifier: 'northcx-web-browsing' }, ctx),
      ]);

      for (const result of results) {
        expect(result.success).toBe(false);
        expect(result.content).toContain('No permission to edit');
      }
      expect(mockGetResourceConfigAccess).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'user-1', workspaceId: 'workspace-1' }),
        'agent',
        'agent-shared',
      );
      expect(mockServiceUpdateConfig).not.toHaveBeenCalled();
      expect(mockUpdateConfig).not.toHaveBeenCalled();
      expect(mockUpdateAgent).not.toHaveBeenCalled();
    });

    it('reports an agent the member cannot see as not found', async () => {
      mockGetResourceConfigAccess.mockResolvedValue('none');

      const result = await createWorkspaceRuntime().updatePrompt({ prompt: 'new prompt' }, ctx);

      expect(result.success).toBe(false);
      expect(result.content).toContain('not found');
      expect(mockUpdateAgent).not.toHaveBeenCalled();
    });
  });

  describe('updatePrompt', () => {
    it('writes and returns the editing agent captured by the invocation', async () => {
      const runtime = createRuntime();
      const result = await runtime.updatePrompt(
        { prompt: 'run-scoped prompt' },
        {
          agentId: 'builder-agent',
          editingAgentId: 'target-agent',
          toolManifestMap: {},
        },
      );

      expect(mockUpdateAgent).toHaveBeenCalledWith('target-agent', {
        editorData: null,
        systemRole: 'run-scoped prompt',
      });
      expect(result).toMatchObject({
        state: {
          agentId: 'target-agent',
          newPrompt: 'run-scoped prompt',
          success: true,
        },
        success: true,
      });
    });
  });

  describe('existence guard (0-row silent no-op)', () => {
    it('updatePrompt fails loudly when the editing agent no longer exists', async () => {
      mockExistsById.mockResolvedValue(false);

      const result = await createRuntime().updatePrompt(
        { prompt: 'orphan prompt' },
        { editingAgentId: 'agent-missing', toolManifestMap: {} },
      );

      expect(result.success).toBe(false);
      expect(result.content).toContain('not found');
      expect(mockUpdateAgent).not.toHaveBeenCalled();
    });

    // updateConfig's own entry guard (pre-existing) resolves via
    // getAgentConfigById — that read stays functionally needed for
    // togglePlugin, so this test exercises that path, not existsById.
    it('updateConfig meta-only writes fail loudly when the editing agent no longer exists', async () => {
      mockGetAgentConfigById.mockResolvedValue(undefined);

      const result = await createRuntime().updateConfig(
        { meta: { title: 'Ghost' } },
        { editingAgentId: 'agent-missing', toolManifestMap: {} },
      );

      expect(result.success).toBe(false);
      expect(result.content).toContain('not found');
      expect(mockUpdateConfig).not.toHaveBeenCalled();
      expect(mockUpdateAgent).not.toHaveBeenCalled();
    });
  });

  describe('installPlugin', () => {
    it('flips an existing disabled builtin-tool entry back to auto, without duplicating it', async () => {
      mockGetAgentConfigById.mockResolvedValue({
        id: 'agent-1',
        plugins: [{ identifier: 'northcx-web-browsing', mode: 'disabled' }],
      });

      const runtime = createRuntime();
      const result = await runtime.installPlugin(
        { identifier: 'northcx-web-browsing' },
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(result.success).toBe(true);
      expect(result.state).toMatchObject({ agentId: 'agent-1' });
      expect(mockUpdateConfig).toHaveBeenCalledWith('agent-1', {
        plugins: [{ identifier: 'northcx-web-browsing', mode: 'auto' }],
      });
    });

    it('writes builtinOverride when enabling an on-demand builtin tool', async () => {
      mockGetAgentConfigById.mockResolvedValue({
        id: 'agent-1',
        plugins: [],
      });

      const runtime = createRuntime();
      const result = await runtime.installPlugin(
        { identifier: 'northcx-calculator' },
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(result.success).toBe(true);
      expect(mockUpdateConfig).toHaveBeenCalledWith('agent-1', {
        plugins: [{ builtinOverride: true, identifier: 'northcx-calculator', mode: 'auto' }],
      });
    });

    it('is a no-op write when the builtin-tool identifier is already enabled', async () => {
      mockGetAgentConfigById.mockResolvedValue({
        id: 'agent-1',
        plugins: ['northcx-web-browsing'],
      });

      const runtime = createRuntime();
      const result = await runtime.installPlugin(
        { identifier: 'northcx-web-browsing' },
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(result.success).toBe(true);
      expect(result.state).toMatchObject({ agentId: 'agent-1' });
      expect(mockUpdateConfig).not.toHaveBeenCalled();
    });

    it('flips an existing disabled my-plugin entry back to auto, without duplicating it', async () => {
      mockGetAgentConfigById.mockResolvedValue({
        id: 'agent-1',
        plugins: [{ identifier: 'my-plugin', mode: 'disabled' }],
      });
      mockFindById.mockResolvedValue({ identifier: 'my-plugin', manifest: { api: [] } });

      const runtime = createRuntime();
      const result = await runtime.installPlugin(
        { identifier: 'my-plugin' },
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(result.success).toBe(true);
      expect(result.state).toMatchObject({ agentId: 'agent-1' });
      expect(mockUpdateConfig).toHaveBeenCalledWith('agent-1', {
        plugins: [{ identifier: 'my-plugin', mode: 'auto' }],
      });
    });
  });

  describe('installPlugin - resolution', () => {
    it('refuses an installed plugin whose manifest lists no tools', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: [] });
      mockFindById.mockResolvedValue({
        identifier: 'adkit',
        manifest: { identifier: 'adkit', type: 'mcp', url: 'https://mcp.adkit.so' },
        type: 'customPlugin',
      });

      const result = await createRuntime().installPlugin(
        { identifier: 'adkit' },
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(result.success).toBe(false);
      expect(result.error).toMatchObject({ type: 'PluginHasNoTools' });
      expect(mockUpdateConfig).not.toHaveBeenCalled();
    });

    it('writes no row and pins nothing for an unknown identifier', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: [] });

      const result = await createRuntime().installPlugin(
        { identifier: 'adkit-ads-mcp' },
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(result.success).toBe(false);
      expect(result.error).toMatchObject({ type: 'PluginNotFound' });
      expect(mockCreatePlugin).not.toHaveBeenCalled();
      expect(mockUpdateConfig).not.toHaveBeenCalled();
    });

    it('refuses a connector that is not connected', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: [] });
      mockResolveConnectors.mockResolvedValue([
        { agentId: 'agent-1', identifier: 'ads-mcp', isEnabled: true, status: 'disconnected' },
      ]);

      const result = await createRuntime().installPlugin(
        { identifier: 'ads-mcp' },
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(mockResolveConnectors).toHaveBeenCalledWith('agent-1');
      expect(result.success).toBe(false);
      expect(result.content).toContain('not connected');
      expect(mockUpdateConfig).not.toHaveBeenCalled();
    });

    it('pins a connected connector', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: [] });
      mockResolveConnectors.mockResolvedValue([
        { identifier: 'ads-mcp', isEnabled: true, status: 'connected' },
      ]);

      const result = await createRuntime().installPlugin(
        { identifier: 'ads-mcp' },
        { editingAgentId: 'agent-1', toolManifestMap: {} },
      );

      expect(result.success).toBe(true);
      expect(mockUpdateConfig).toHaveBeenCalledWith('agent-1', {
        plugins: [{ identifier: 'ads-mcp', mode: 'auto' }],
      });
    });
  });
});

// A builder run whose tool context lost `editingAgentId` used to fall back to
// `ctx.agentId` — the builder builtin itself — and report success while the
// agent the user was editing stayed untouched.
describe('agentBuilderRuntime without an editing target', () => {
  const builderRunCtx = {
    agentId: 'agt_builder_virtual',
    serverDB: {} as never,
    toolManifestMap: {},
    userId: 'user-1',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetAgentConfigById.mockResolvedValue({ plugins: [] });
  });

  it('updatePrompt refuses instead of writing to the builder itself', async () => {
    const runtime = agentBuilderRuntime.factory(builderRunCtx);
    const result = await runtime.updatePrompt({ prompt: 'NEW PROMPT' }, builderRunCtx);

    expect(mockUpdateAgent).not.toHaveBeenCalled();
    expect(result).toMatchObject({ error: { type: 'NoEditingTarget' }, success: false });
  });

  it('updateConfig refuses instead of writing to the builder itself', async () => {
    const runtime = agentBuilderRuntime.factory(builderRunCtx);
    const result = await runtime.updateConfig(
      { config: { params: { temperature: 0.8 } } } as any,
      builderRunCtx,
    );

    expect(mockServiceUpdateConfig).not.toHaveBeenCalled();
    expect(mockUpdateAgent).not.toHaveBeenCalled();
    expect(result).toMatchObject({ error: { type: 'NoEditingTarget' }, success: false });
  });

  it('installPlugin refuses instead of writing to the builder itself', async () => {
    const runtime = agentBuilderRuntime.factory(builderRunCtx);
    const result = await runtime.installPlugin(
      { identifier: 'northcx-web-browsing' },
      builderRunCtx,
    );

    expect(mockUpdateConfig).not.toHaveBeenCalled();
    expect(result).toMatchObject({ error: { type: 'NoEditingTarget' }, success: false });
  });
});
