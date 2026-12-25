import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AgentModel } from '@/database/models/agent';
import { PluginModel } from '@/database/models/plugin';

import { agentManagementRuntime } from '../agentManagement';

const {
  mockCanPerformResourceAction,
  mockDeleteAgent,
  mockGetResourceConfigAccess,
  mockGetResourceMeta,
  mockCountAgents,
  mockCreateAgent,
  mockQueryAgents,
  mockExistsById,
  mockGetAgentConfigById,
  mockServiceUpdateConfig,
  mockUpdateAgent,
  mockUpdateConfig,
  mockFindById,
  mockCreatePlugin,
  mockQueryConnectorsByIdentifiers,
  mockQueryPlugins,
  mockResolveConnectors,
  mockUpdatePlugin,
} = vi.hoisted(() => ({
  mockCanPerformResourceAction: vi.fn(),
  mockDeleteAgent: vi.fn(),
  mockGetResourceConfigAccess: vi.fn(),
  mockGetResourceMeta: vi.fn(),
  mockCountAgents: vi.fn(),
  mockCreateAgent: vi.fn(),
  mockCreatePlugin: vi.fn(),
  mockFindById: vi.fn(),
  mockQueryConnectorsByIdentifiers: vi.fn(),
  mockQueryPlugins: vi.fn(),
  mockResolveConnectors: vi.fn(),
  mockUpdatePlugin: vi.fn(),
  mockExistsById: vi.fn(),
  mockGetAgentConfigById: vi.fn(),
  mockQueryAgents: vi.fn(),
  mockServiceUpdateConfig: vi.fn(),
  mockUpdateAgent: vi.fn(),
  mockUpdateConfig: vi.fn(),
}));

vi.mock('@/server/services/agent', () => ({
  AgentService: vi.fn(function () {
    return { updateAgentConfig: mockServiceUpdateConfig };
  }),
}));

vi.mock('@/database/models/agent', () => ({
  AgentModel: vi.fn(function () {
    return {
      countAgents: mockCountAgents,
      create: mockCreateAgent,
      delete: mockDeleteAgent,
      existsById: mockExistsById,
      getAgentConfigById: mockGetAgentConfigById,
      queryAgents: mockQueryAgents,
      update: mockUpdateAgent,
      updateConfig: mockUpdateConfig,
    };
  }),
}));

vi.mock('@/server/routers/lambda/_helpers/resourceConfigGuard', () => ({
  getResourceConfigAccess: mockGetResourceConfigAccess,
}));

vi.mock('@/server/services/resourcePermission', () => ({
  canPerformResourceAction: mockCanPerformResourceAction,
  getResourceMeta: mockGetResourceMeta,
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
    return {
      queryAvailableForAgent: mockResolveConnectors,
      queryByIdentifiers: mockQueryConnectorsByIdentifiers,
      resolveAll: mockResolveConnectors,
    };
  }),
}));

const createRuntime = () =>
  agentManagementRuntime.factory({
    serverDB: {} as never,
    toolManifestMap: {},
    userId: 'user-1',
  });

const createWorkspaceRuntime = () =>
  agentManagementRuntime.factory({
    serverDB: {} as never,
    toolManifestMap: {},
    userId: 'user-1',
    workspaceId: 'workspace-1',
  });

const makeAgents = (count: number, startIndex = 0) =>
  Array.from({ length: count }, (_, i) => ({
    avatar: null,
    backgroundColor: null,
    description: null,
    id: `agent-${startIndex + i}`,
    title: `Agent ${startIndex + i}`,
  }));

describe('agentManagementRuntime', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockExistsById.mockResolvedValue(true);
    mockGetResourceConfigAccess.mockResolvedValue('full');
    mockDeleteAgent.mockResolvedValue({ releasedFiles: [] });
    mockServiceUpdateConfig.mockImplementation((...args) => mockUpdateConfig(...args));
    mockResolveConnectors.mockResolvedValue([]);
    mockQueryConnectorsByIdentifiers.mockResolvedValue([]);
    mockQueryPlugins.mockResolvedValue([]);
  });

  it('does not persist a model change rejected by the shared-agent policy', async () => {
    mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', provider: 'northcx' });
    mockServiceUpdateConfig.mockRejectedValueOnce(new Error('Shared agent provider is restricted'));
    const result = await createRuntime().updateAgent({
      agentId: 'agent-1',
      config: { model: 'gpt-4o', provider: 'openai' },
    });
    expect(result.success).toBe(false);
    expect(result.content).toContain('Shared agent provider is restricted');
    expect(mockUpdateConfig).not.toHaveBeenCalled();
  });

  it('declares the agent management runtime identifier', () => {
    expect(agentManagementRuntime.identifier).toBe('northcx-agent-management');
  });

  it('throws if required server context is missing', () => {
    expect(() => agentManagementRuntime.factory({ toolManifestMap: {} })).toThrow(
      'userId and serverDB are required for Agent Management execution',
    );
  });

  it('scopes agent and plugin models to workspace context', () => {
    createWorkspaceRuntime();

    expect(AgentModel).toHaveBeenCalledWith(expect.anything(), 'user-1', 'workspace-1');
    expect(PluginModel).toHaveBeenCalledWith(expect.anything(), 'user-1', 'workspace-1');
  });

  describe('createAgent', () => {
    beforeEach(() => mockCreateAgent.mockResolvedValue({ id: 'agt_new' }));

    it('defaults the new agent to auto device selection', async () => {
      const result = await createRuntime().createAgent({ title: 'Env test' } as any);

      expect(result.success).toBe(true);
      expect(mockCreateAgent).toHaveBeenCalledWith(
        expect.objectContaining({ agencyConfig: { executionTarget: 'auto' }, title: 'Env test' }),
      );
    });

    it('leaves a heterogeneous agent to its own runtime', async () => {
      await createRuntime().createAgent({ model: 'claude-code', title: 'CC' } as any);

      expect(mockCreateAgent.mock.calls[0][0]).not.toHaveProperty('agencyConfig');
    });
  });

  describe('existence guard (0-row silent no-op)', () => {
    it('updateAgent fails loudly for an agent that does not exist', async () => {
      mockExistsById.mockResolvedValue(false);

      const result = await createRuntime().updateAgent({
        agentId: 'agent-missing',
        config: { model: 'gpt-4o' },
      });

      expect(result.success).toBe(false);
      expect(result.content).toContain('not found');
      expect(mockServiceUpdateConfig).not.toHaveBeenCalled();
      expect(mockUpdateAgent).not.toHaveBeenCalled();
    });

    it('updateAgent still writes meta once the guard passes', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1' });

      const result = await createRuntime().updateAgent({
        agentId: 'agent-1',
        meta: { title: 'Renamed' },
      });

      expect(result.success).toBe(true);
      expect(mockUpdateAgent).toHaveBeenCalledWith('agent-1', { title: 'Renamed' });
    });

    it('updatePrompt fails loudly for an agent that does not exist', async () => {
      mockExistsById.mockResolvedValue(false);

      const result = await createRuntime().updatePrompt({
        agentId: 'agent-missing',
        prompt: 'new prompt',
      });

      expect(result.success).toBe(false);
      expect(result.content).toContain('not found');
      expect(mockUpdateAgent).not.toHaveBeenCalled();
    });

    it('updatePrompt writes through once the guard passes', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1' });

      const result = await createRuntime().updatePrompt({
        agentId: 'agent-1',
        prompt: 'new prompt',
      });

      expect(result.success).toBe(true);
      expect(mockUpdateAgent).toHaveBeenCalledWith('agent-1', {
        editorData: null,
        systemRole: 'new prompt',
      });
    });
  });

  describe('resource access levels', () => {
    it('does not update an agent the member may only use', async () => {
      mockGetResourceConfigAccess.mockResolvedValue('profile');

      const result = await createWorkspaceRuntime().updateAgent({
        agentId: 'agent-shared',
        config: { model: 'gpt-4o' },
        meta: { title: 'Renamed' },
      });

      expect(result.success).toBe(false);
      expect(result.content).toContain('No permission to edit');
      expect(mockGetResourceConfigAccess).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'user-1', workspaceId: 'workspace-1' }),
        'agent',
        'agent-shared',
      );
      expect(mockServiceUpdateConfig).not.toHaveBeenCalled();
      expect(mockUpdateAgent).not.toHaveBeenCalled();
    });

    it('does not rewrite the prompt of an agent the member may only use', async () => {
      mockGetResourceConfigAccess.mockResolvedValue('profile');

      const result = await createWorkspaceRuntime().updatePrompt({
        agentId: 'agent-shared',
        prompt: 'new prompt',
      });

      expect(result.success).toBe(false);
      expect(mockUpdateAgent).not.toHaveBeenCalled();
    });

    it('does not enable tools on an agent the member may only use', async () => {
      mockGetResourceConfigAccess.mockResolvedValue('profile');
      mockGetAgentConfigById.mockResolvedValueOnce({ id: 'agent-shared', plugins: [] });

      const result = await createWorkspaceRuntime().installPlugin({
        agentId: 'agent-shared',
        identifier: 'northcx-web-browsing',
      });

      expect(result.success).toBe(false);
      expect(mockUpdateConfig).not.toHaveBeenCalled();
    });

    it('shows only the profile of an agent the member may only use', async () => {
      mockGetResourceConfigAccess.mockResolvedValue('profile');
      mockGetAgentConfigById.mockResolvedValueOnce({
        description: 'Shared helper',
        model: 'gpt-4o',
        plugins: ['northcx-web-browsing'],
        provider: 'openai',
        systemRole: 'Secret instructions',
        title: 'Helper',
      });

      const result = await createWorkspaceRuntime().getAgentDetail({ agentId: 'agent-shared' });

      expect(result.success).toBe(true);
      expect(result.content).toContain('Helper');
      expect(result.content).not.toContain('Secret instructions');
      expect(result.content).not.toContain('northcx-web-browsing');
      expect(result.state.config.systemRole).toBeUndefined();
      expect(result.state.config.plugins).toBeUndefined();
    });

    it('keeps the full detail for members who may edit the agent', async () => {
      mockGetAgentConfigById.mockResolvedValueOnce({ systemRole: 'Instructions', title: 'Helper' });

      const result = await createWorkspaceRuntime().getAgentDetail({ agentId: 'agent-1' });

      expect(result.content).toContain('Instructions');
    });

    it("does not delete another member's agent", async () => {
      mockGetResourceMeta.mockResolvedValue({
        userId: 'user-2',
        visibility: 'public',
        workspaceId: 'workspace-1',
      });
      mockCanPerformResourceAction.mockResolvedValue(false);

      const result = await createWorkspaceRuntime().deleteAgent({ agentId: 'agent-shared' });

      expect(result.success).toBe(false);
      expect(result.content).toContain('No permission to delete');
      expect(mockCanPerformResourceAction).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'delete', resourceId: 'agent-shared' }),
      );
      expect(mockDeleteAgent).not.toHaveBeenCalled();
    });

    it('deletes an agent the member may delete', async () => {
      mockGetResourceMeta.mockResolvedValue({
        userId: 'user-1',
        visibility: 'public',
        workspaceId: 'workspace-1',
      });
      mockCanPerformResourceAction.mockResolvedValue(true);

      const result = await createWorkspaceRuntime().deleteAgent({ agentId: 'agent-1' });

      expect(result.success).toBe(true);
      expect(mockDeleteAgent).toHaveBeenCalledWith('agent-1', expect.anything());
    });

    it('reports an agent outside the workspace as not found', async () => {
      mockGetResourceMeta.mockResolvedValue(null);

      const result = await createWorkspaceRuntime().deleteAgent({ agentId: 'agent-gone' });

      expect(result.success).toBe(false);
      expect(result.content).toContain('not found');
      expect(mockDeleteAgent).not.toHaveBeenCalled();
    });

    it('deletes without a workspace check outside a workspace', async () => {
      const result = await createRuntime().deleteAgent({ agentId: 'agent-1' });

      expect(result.success).toBe(true);
      expect(mockGetResourceMeta).not.toHaveBeenCalled();
      expect(mockDeleteAgent).toHaveBeenCalled();
    });
  });

  describe('callAgent', () => {
    it('fails when the server sub-agent runner is unavailable', async () => {
      const runtime = createRuntime();

      const result = await runtime.callAgent(
        {
          agentId: 'agent-target',
          instruction: 'Do delegated work',
        },
        { toolManifestMap: {} },
      );

      expect(result.success).toBe(false);
      expect(result.error).toMatchObject({ code: 'AGENT_CALL_UNAVAILABLE' });
    });

    it('returns a deferred tool result and forks the target agent through the sub-agent runner', async () => {
      const run = vi.fn().mockResolvedValue({
        started: true,
        subOperationId: 'op-child',
        threadId: 'thread-child',
      });
      const runtime = createRuntime();

      const result = await runtime.callAgent(
        {
          agentId: 'agent-target',
          instruction: 'Do delegated work',
        },
        {
          subAgent: { run },
          toolManifestMap: {},
        },
      );

      expect(run).toHaveBeenCalledWith({
        agentId: 'agent-target',
        background: false,
        description: 'Call agent agent-target',
        instruction: 'Do delegated work',
        timeout: 1_800_000,
      });
      expect(result).toMatchObject({
        content: '',
        deferred: true,
        success: true,
      });
      expect(result.state).toMatchObject({
        status: 'pending',
        subOperationId: 'op-child',
        targetAgentId: 'agent-target',
        threadId: 'thread-child',
      });
    });

    it('returns a non-deferred failure when the target agent cannot start', async () => {
      const run = vi.fn().mockResolvedValue({
        started: false,
        threadId: '',
      });
      const runtime = createRuntime();

      const result = await runtime.callAgent(
        {
          agentId: 'agent-target',
          instruction: 'Do delegated work',
        },
        {
          subAgent: { run },
          toolManifestMap: {},
        },
      );

      expect(result.success).toBe(false);
      expect(result.error).toMatchObject({
        code: 'AGENT_CALL_START_FAILED',
      });
      expect(result.deferred).toBeUndefined();
    });

    it('surfaces the underlying start error so the failure is diagnosable', async () => {
      const run = vi.fn().mockResolvedValue({
        error: 'Agent not found: agent-target',
        started: false,
        threadId: '',
      });
      const runtime = createRuntime();

      const result = await runtime.callAgent(
        { agentId: 'agent-target', instruction: 'Do delegated work' },
        { subAgent: { run }, toolManifestMap: {} },
      );

      expect(result.success).toBe(false);
      expect(result.content).toBe(
        'Agent "agent-target" failed to start: Agent not found: agent-target',
      );
      expect(result.error).toMatchObject({
        code: 'AGENT_CALL_START_FAILED',
        message: 'Agent "agent-target" failed to start: Agent not found: agent-target',
      });
    });

    it('rejects nested server callAgent execution', async () => {
      const run = vi.fn();
      const runtime = createRuntime();

      const result = await runtime.callAgent(
        {
          agentId: 'agent-target',
          instruction: 'Do delegated work',
        },
        {
          isSubAgent: true,
          subAgent: { run },
          toolManifestMap: {},
        },
      );

      expect(result.success).toBe(false);
      expect(result.error).toMatchObject({ code: 'NESTED_AGENT_CALL_NOT_ALLOWED' });
      expect(run).not.toHaveBeenCalled();
    });
  });

  describe('searchAgent', () => {
    it('reports the real total and a pagination hint when more agents exist', async () => {
      mockQueryAgents.mockResolvedValue(makeAgents(20));
      mockCountAgents.mockResolvedValue(137);

      const runtime = createRuntime();
      const result = await runtime.searchAgent({ limit: 20 });

      expect(mockQueryAgents).toHaveBeenCalledWith({
        includeInbox: false,
        keyword: undefined,
        limit: 20,
        offset: 0,
      });
      expect(result.success).toBe(true);
      expect(result.content).toContain('Found 137 agents in your workspace, showing 1-20');
      expect(result.content).toContain('call searchAgent with offset=20');
      expect(result.state).toMatchObject({ hasMore: true, offset: 0, totalCount: 137 });
    });

    it('passes offset through and computes the next page hint from it', async () => {
      mockQueryAgents.mockResolvedValue(makeAgents(20, 20));
      mockCountAgents.mockResolvedValue(50);

      const runtime = createRuntime();
      const result = await runtime.searchAgent({ limit: 20, offset: 20 });

      expect(mockQueryAgents).toHaveBeenCalledWith({
        includeInbox: false,
        keyword: undefined,
        limit: 20,
        offset: 20,
      });
      expect(result.content).toContain('Found 50 agents in your workspace, showing 21-40');
      expect(result.content).toContain('call searchAgent with offset=40');
      expect(result.state).toMatchObject({ hasMore: true, offset: 20, totalCount: 50 });
    });

    it('notes when the requested limit is capped', async () => {
      mockQueryAgents.mockResolvedValue(makeAgents(1));
      mockCountAgents.mockResolvedValue(1);

      const runtime = createRuntime();
      const result = await runtime.searchAgent({ limit: 50 });

      expect(mockQueryAgents).toHaveBeenCalledWith({
        includeInbox: false,
        keyword: undefined,
        limit: 20,
        offset: 0,
      });
      expect(result.content).toContain(
        'Requested limit 50 exceeds the maximum of 20; results were capped at 20 per call.',
      );
      expect(result.state).toMatchObject({ hasMore: false });
    });

    it('excludes the inbox from the management search and its total', async () => {
      // This is the CRUD surface: ids it returns can be sent to deleteAgent.
      // The inbox is product-owned and cannot be deleted, so it must not be
      // offered here — and the count has to match the list, or pagination lies.
      mockQueryAgents.mockResolvedValue(makeAgents(1));
      mockCountAgents.mockResolvedValue(1);

      const runtime = createRuntime();
      await runtime.searchAgent({ keyword: 'northcx' });

      expect(mockQueryAgents).toHaveBeenCalledWith({
        includeInbox: false,
        keyword: 'northcx',
        limit: 10,
        offset: 0,
      });
      expect(mockCountAgents).toHaveBeenCalledWith({ includeInbox: false, keyword: 'northcx' });
    });

    it('returns no agents found when nothing matches', async () => {
      mockQueryAgents.mockResolvedValue([]);
      mockCountAgents.mockResolvedValue(0);

      const runtime = createRuntime();
      const result = await runtime.searchAgent({ keyword: 'nonexistent' });

      expect(result.success).toBe(true);
      expect(result.content).toContain('No agents matched');
    });

    it('explains an out-of-range offset instead of claiming no matches', async () => {
      mockQueryAgents.mockResolvedValue([]);
      mockCountAgents.mockResolvedValue(37);

      const runtime = createRuntime();
      const result = await runtime.searchAgent({ offset: 200 });

      expect(result.success).toBe(true);
      expect(result.content).toContain('No agents at offset 200; only 37 match');
    });

    it('surfaces heteroType for heterogeneous workspace agents', async () => {
      mockQueryAgents.mockResolvedValue([
        {
          avatar: null,
          backgroundColor: null,
          description: null,
          heteroType: 'claude-code',
          id: 'agent-cc',
          title: 'CC 2号机',
        },
      ]);
      mockCountAgents.mockResolvedValue(1);

      const runtime = createRuntime();
      const result = await runtime.searchAgent({});

      expect(result.success).toBe(true);
      expect(result.content).toContain('heteroType="claude-code"');
      expect(result.content).toContain('heterogeneous agents');
      expect(result.state).toMatchObject({
        agents: [expect.objectContaining({ id: 'agent-cc', heteroType: 'claude-code' })],
      });
    });

    it('handles search failure', async () => {
      mockQueryAgents.mockRejectedValue(new Error('DB unavailable'));
      mockCountAgents.mockResolvedValue(0);

      const runtime = createRuntime();
      const result = await runtime.searchAgent({});

      expect(result.success).toBe(false);
      expect(result.content).toContain('Failed to search agents');
    });
  });

  describe('installPlugin', () => {
    it('pins a connected connector without writing a plugin row', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: ['plugin-a'] });
      mockFindById.mockResolvedValue(undefined);
      mockResolveConnectors.mockResolvedValue([
        { identifier: 'plugin-b', isEnabled: true, status: 'connected' },
      ]);

      const runtime = createWorkspaceRuntime();
      const result = await runtime.installPlugin({
        agentId: 'agent-1',
        identifier: 'plugin-b',
      });

      expect(result.success).toBe(true);
      expect(mockCreatePlugin).not.toHaveBeenCalled();
      expect(mockUpdatePlugin).not.toHaveBeenCalled();
      expect(mockUpdateConfig).toHaveBeenCalledWith('agent-1', {
        plugins: ['plugin-a', { identifier: 'plugin-b', mode: 'auto' }],
      });
    });

    // Vent msg_f46kelJyavbcB2Xkz9: `adkit` was a custom MCP behind OAuth whose
    // manifest never listed tools; installPlugin reported success while every
    // activateTools call returned "Not found".
    it('refuses an installed plugin whose manifest lists no tools', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: [] });
      mockFindById.mockResolvedValue({
        identifier: 'adkit',
        manifest: { identifier: 'adkit', type: 'mcp', url: 'https://mcp.adkit.so' },
        type: 'customPlugin',
      });

      const result = await createRuntime().installPlugin({
        agentId: 'agent-1',
        identifier: 'adkit',
      });

      expect(result.success).toBe(false);
      expect(result.error).toMatchObject({ type: 'PluginHasNoTools' });
      expect(result.content).toContain('Connectors');
      expect(mockUpdateConfig).not.toHaveBeenCalled();
    });

    it('writes no bare row for an unknown id', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: [] });
      mockFindById.mockResolvedValue(undefined);

      const result = await createRuntime().installPlugin({
        agentId: 'agent-1',
        identifier: 'adkit-ads-mcp',
      });

      expect(result.success).toBe(false);
      expect(result.error).toMatchObject({ type: 'PluginNotFound' });
      expect(mockCreatePlugin).not.toHaveBeenCalled();
      expect(mockUpdateConfig).not.toHaveBeenCalled();
    });

    it('refuses an official integration that is not connected', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: [] });
      mockFindById.mockResolvedValue(undefined);

      const result = await createRuntime().installPlugin({
        agentId: 'agent-1',
        identifier: 'gmail',
      });

      expect(result.success).toBe(false);
      expect(result.error).toMatchObject({ type: 'PluginNotConnected' });
      expect(mockUpdateConfig).not.toHaveBeenCalled();
    });

    it('pins a builtin tool without registering a plugin row', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', plugins: [] });

      const result = await createRuntime().installPlugin({
        agentId: 'agent-1',
        identifier: 'northcx-web-browsing',
      });

      expect(result.success).toBe(true);
      expect(result.content).not.toContain('next run');
      expect(mockCreatePlugin).not.toHaveBeenCalled();
      expect(mockUpdateConfig).toHaveBeenCalledWith('agent-1', {
        plugins: [{ identifier: 'northcx-web-browsing', mode: 'auto' }],
      });
    });

    it('flips an existing disabled object entry back to pinned in place, without duplicating it', async () => {
      mockGetAgentConfigById.mockResolvedValue({
        id: 'agent-1',
        plugins: ['plugin-a', { identifier: 'plugin-b', mode: 'disabled' }],
      });
      mockFindById.mockResolvedValue({ identifier: 'plugin-b', manifest: { api: [] } });

      const runtime = createRuntime();
      const result = await runtime.installPlugin({ agentId: 'agent-1', identifier: 'plugin-b' });

      expect(result.success).toBe(true);
      expect(mockUpdateConfig).toHaveBeenCalledWith('agent-1', {
        plugins: ['plugin-a', { identifier: 'plugin-b', mode: 'auto' }],
      });
    });

    it('is a no-op write when the identifier is already pinned', async () => {
      mockGetAgentConfigById.mockResolvedValue({
        id: 'agent-1',
        plugins: ['plugin-a', 'plugin-b'],
      });
      mockFindById.mockResolvedValue({ identifier: 'plugin-b', manifest: { api: [] } });

      const runtime = createRuntime();
      const result = await runtime.installPlugin({ agentId: 'agent-1', identifier: 'plugin-b' });

      expect(result.success).toBe(true);
      expect(mockUpdateConfig).not.toHaveBeenCalled();
    });
  });

  describe('getAgentDetail', () => {
    it('reports an unknown agent as not found', async () => {
      mockGetAgentConfigById.mockResolvedValue(null);

      const result = await createRuntime().getAgentDetail({ agentId: 'ghost-id' });

      expect(result).toMatchObject({ content: 'Agent "ghost-id" not found.', success: false });
    });

    it('reads an agent of the workspace', async () => {
      mockGetAgentConfigById.mockResolvedValue({ id: 'agent-1', provider: 'northcx' });

      const result = await createRuntime().getAgentDetail({ agentId: 'agent-1' });

      expect(result.success).toBe(true);
    });
  });
});
