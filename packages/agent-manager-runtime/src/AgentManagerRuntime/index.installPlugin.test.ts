import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ComposioServerStatus } from '@/store/tool/slices/composioStore/types';

import type { IAgentService } from '../types';
import { AgentManagerRuntime } from './index';

/**
 * installPlugin branches: Composio (with its OAuth window),
 * the user's own connectors and plugins, and the thrown-error path. Every store call goes through one
 * shared object per store so a test can assert what was written.
 */
const mocks = vi.hoisted(() => ({
  agentState: {
    agentMap: {} as Record<string, unknown>,
    internal_dispatchAgentMap: vi.fn(),
    optimisticUpdateAgentConfig: vi.fn(),
  },
  agentConfig: { plugins: [] as unknown[] },
  composioServers: [] as unknown[],
  installedPlugin: null as unknown,
  isPluginInstalled: false,
  getComposioApp: vi.fn(),
  toolState: {
    connectors: [] as unknown[],
    createComposioConnection: vi.fn(),
    refreshComposioConnectionStatus: vi.fn(),
  },
  userId: 'user-1' as string | undefined,
}));

vi.mock('@northcx/const', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getComposioAppByIdentifier: mocks.getComposioApp,
}));
vi.mock('@/store/agent', () => ({ getAgentStoreState: () => mocks.agentState }));
vi.mock('@/store/agent/selectors/selectors', () => ({
  agentSelectors: { getAgentConfigById: () => () => mocks.agentConfig },
}));
vi.mock('@/store/aiInfra', () => ({ getAiInfraStoreState: vi.fn() }));
vi.mock('@/store/tool', () => ({ getToolStoreState: () => mocks.toolState }));
vi.mock('@/store/tool/selectors', () => ({
  builtinToolSelectors: { metaList: () => [] },
  composioStoreSelectors: { getServers: () => mocks.composioServers },
  pluginSelectors: {
    getInstalledPluginById: () => () => mocks.installedPlugin,
    isPluginInstalled: () => () => mocks.isPluginInstalled,
  },
}));
vi.mock('@/store/user', () => ({ getUserStoreState: () => ({}) }));
vi.mock('@/store/user/selectors', () => ({
  userProfileSelectors: { userId: () => mocks.userId },
}));

const agentService = { getAgentConfigById: vi.fn() } as unknown as IAgentService;
const runtime = () => new AgentManagerRuntime({ agentService });

const composio = { appSlug: 'NOTION', label: 'Notion', serverType: 'composio' };

const install = (identifier: string) => runtime().installPlugin('agent-1', { identifier });

/** Stub window.open with a popup that is already closed when first checked. */
const openClosedPopup = () =>
  vi.spyOn(window, 'open').mockReturnValue({ closed: true } as unknown as Window);

/** Run an install that waits on the OAuth popup, ticking past the 500ms close check. */
const installThroughPopup = async (identifier: string) => {
  const pending = install(identifier);
  await vi.advanceTimersByTimeAsync(500);
  return pending;
};

const enabledPinned = (identifier: string) =>
  expect(mocks.agentState.optimisticUpdateAgentConfig).toHaveBeenCalledWith('agent-1', {
    plugins: [{ identifier, mode: 'auto' }],
  });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('global_serverConfigStore', {
    getState: () => ({ serverConfig: { enableComposio: true } }),
  });
  mocks.agentState.agentMap = { 'agent-1': {} };
  mocks.agentConfig.plugins = [];
  mocks.composioServers = [];
  mocks.toolState.connectors = [];
  mocks.installedPlugin = null;
  mocks.isPluginInstalled = false;
  mocks.userId = 'user-1';
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('installPlugin · Composio', () => {
  beforeEach(() => {
    mocks.getComposioApp.mockReturnValue(composio);
  });

  it('enables an already active connection', async () => {
    mocks.composioServers = [{ identifier: 'notion', status: ComposioServerStatus.ACTIVE }];

    const result = await install('notion');

    expect(result).toMatchObject({
      content: 'Successfully enabled Composio tool: Notion',
      state: { installed: true, isComposio: true, serverStatus: 'connected' },
      success: true,
    });
    enabledPinned('notion');
  });

  it('enables a pending connection once its OAuth popup completes', async () => {
    vi.useFakeTimers();
    openClosedPopup();
    mocks.composioServers = [
      {
        identifier: 'notion',
        redirectUrl: 'https://auth',
        status: ComposioServerStatus.PENDING_AUTH,
      },
    ];
    mocks.toolState.refreshComposioConnectionStatus.mockImplementation(async () => {
      mocks.composioServers = [{ identifier: 'notion', status: ComposioServerStatus.ACTIVE }];
    });

    const result = await installThroughPopup('notion');

    expect(window.open).toHaveBeenCalledWith('https://auth', '_blank', 'width=600,height=700');
    expect(result).toMatchObject({
      content: 'Successfully connected and enabled Composio tool: Notion',
      success: true,
    });
    enabledPinned('notion');
  });

  it('reports a pending connection without a redirect URL as failed authorization', async () => {
    mocks.composioServers = [{ identifier: 'notion', status: ComposioServerStatus.PENDING_AUTH }];

    const result = await install('notion');

    expect(result).toMatchObject({
      state: { installed: false, serverStatus: 'pending_auth' },
      success: false,
    });
    expect(result.content).toContain('OAuth authorization was cancelled or failed');
    expect(mocks.agentState.optimisticUpdateAgentConfig).not.toHaveBeenCalled();
  });

  it('refuses to create a connection without a signed-in user', async () => {
    mocks.userId = undefined;

    const result = await install('notion');

    expect(result).toMatchObject({ error: { type: 'AuthRequired' }, success: false });
    expect(mocks.toolState.createComposioConnection).not.toHaveBeenCalled();
  });

  it('enables a newly created connection that is already active', async () => {
    mocks.toolState.createComposioConnection.mockResolvedValue({
      identifier: 'notion',
      status: ComposioServerStatus.ACTIVE,
    });

    const result = await install('notion');

    expect(mocks.toolState.createComposioConnection).toHaveBeenCalledWith({
      appSlug: 'NOTION',
      identifier: 'notion',
      label: 'Notion',
    });
    expect(mocks.toolState.refreshComposioConnectionStatus).toHaveBeenCalledWith('notion');
    expect(result).toMatchObject({ state: { serverStatus: 'connected' }, success: true });
    enabledPinned('notion');
  });

  it('reports a ComposioError when the connection cannot be created', async () => {
    mocks.toolState.createComposioConnection.mockResolvedValue(undefined);

    const result = await install('notion');

    expect(result).toMatchObject({
      content: 'Failed to connect Composio tool: Notion',
      error: { type: 'ComposioError' },
      success: false,
    });
  });
});

describe('installPlugin · own connectors and plugins', () => {
  beforeEach(() => {
    mocks.getComposioApp.mockReturnValue(undefined);
  });

  it('enables an installed plugin under its title', async () => {
    mocks.isPluginInstalled = true;
    mocks.installedPlugin = { manifest: { meta: { title: 'Weather' } } };

    const result = await install('weather');

    expect(result).toMatchObject({
      content: 'Successfully enabled "Weather" for the current agent.',
      state: { pluginName: 'Weather' },
      success: true,
    });
    enabledPinned('weather');
  });

  it('enables a connected connector the user added', async () => {
    mocks.toolState.connectors = [
      { identifier: 'crm', isEnabled: true, name: 'CRM', status: 'connected' },
    ];

    expect(await install('crm')).toMatchObject({ success: true });
    enabledPinned('crm');
  });

  it.each([
    { isEnabled: false, status: 'connected' },
    { isEnabled: true, status: 'disconnected' },
  ])('leaves a connector that cannot run off ($status, enabled=$isEnabled)', async (row) => {
    mocks.toolState.connectors = [{ identifier: 'crm', ...row }];

    const result = await install('crm');

    expect(result).toMatchObject({ error: { type: 'PluginNotFound' }, success: false });
    expect(result.content).toContain('Settings → Connectors');
    expect(mocks.agentState.optimisticUpdateAgentConfig).not.toHaveBeenCalled();
  });

  it('loads an agent that is not in the store before enabling the plugin', async () => {
    mocks.agentState.agentMap = {};
    mocks.isPluginInstalled = true;
    vi.mocked(agentService.getAgentConfigById).mockResolvedValue({ plugins: [] } as any);

    await install('weather');

    expect(agentService.getAgentConfigById).toHaveBeenCalledWith('agent-1');
    expect(mocks.agentState.internal_dispatchAgentMap).toHaveBeenCalledWith('agent-1', {
      plugins: [],
    });
  });

  it('turns a thrown error into a failed result that keeps the plugin state', async () => {
    mocks.getComposioApp.mockImplementation(() => {
      throw new Error('boom');
    });

    const result = await install('weather');

    expect(result).toMatchObject({
      content: 'Failed to install plugin: boom',
      error: { message: 'boom', type: 'RuntimeError' },
      state: { error: 'boom', installed: false, pluginId: 'weather', success: false },
      success: false,
    });
  });
});
