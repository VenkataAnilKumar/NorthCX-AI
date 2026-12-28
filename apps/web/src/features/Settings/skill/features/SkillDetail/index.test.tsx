/**
 * @vitest-environment happy-dom
 */
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import SkillDetail from './index';

const mocks = vi.hoisted(() => {
  const toolState = {
    agentSkillListMap: {} as Record<
      string,
      Array<{ id: string; identifier: string; userId?: string }>
    >,
    builtinSkills: [],
    connectors: [] as Array<{ id: string; identifier: string }>,
    deleteAgentSkill: vi.fn(),
    useFetchAgentBoundConnectors: vi.fn(() => ({ isValidating: false })),
    fetchConnectors: vi.fn(),
    installBuiltinTool: vi.fn(),
    installedBuiltinIds: [] as string[],
    isAgentBoundInit: false,
    installedPlugins: [] as Array<{
      customParams?: { mcp?: Record<string, unknown> };
      identifier: string;
      type: string;
    }>,
    syncBuiltinTool: vi.fn(),
    syncPluginTools: vi.fn(),
    uninstallBuiltinTool: vi.fn(),
  };

  function selectToolStore<T>(selector: (state: typeof toolState) => T): T {
    return selector(toolState);
  }

  const useToolStoreWithState = Object.assign(vi.fn(selectToolStore), {
    getState: vi.fn(() => toolState),
  });

  return {
    confirmModal: vi.fn(),
    permissions: {
      create_content: true,
      edit_own_content: true,
      manage_settings: true,
    },
    toolState,
    useToolStore: useToolStoreWithState,
    userState: { userId: 'user-id' },
  };
});

vi.mock('@northcx/const', () => ({
  hasCallableMcpEndpoint: (connector: { mcpConnectionType?: string; mcpServerUrl?: string }) =>
    Boolean(
      connector.mcpServerUrl ||
      connector.mcpConnectionType === 'stdio' ||
      connector.mcpConnectionType === 'cloud',
    ),
  isDesktop: false,
}));

vi.mock('@lobehub/ui', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  confirmModal: mocks.confirmModal,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string; name?: string } | string) => {
      const translations: Record<string, string> = {
        'tools.legacyConnector.configure': 'Configure',
        'tools.legacyConnector.upgradeDesc':
          'This connector still uses the legacy plugin format. Configure it to finish upgrading, then manage its tool permissions here.',
        'tools.noConfigurablePermissions':
          'This skill does not expose configurable tool permissions.',
      };

      if (translations[key]) return translations[key];
      if (typeof options === 'object' && options?.defaultValue) return options.defaultValue;

      return key;
    },
  }),
}));

vi.mock('@/features/AgentSkillDetail', () => ({
  default: () => <div data-testid="agent-skill-detail" />,
}));

vi.mock('@/features/Connectors', () => ({
  ConnectorDetail: ({ connectorId }: { connectorId: string }) => (
    <div data-testid="connector-detail">{connectorId}</div>
  ),
  CustomConnectorModal: ({ open }: { open?: boolean }) =>
    open ? <div data-testid="migration-modal" /> : null,
}));

vi.mock('@/hooks/usePermission', () => ({
  usePermission: (action: 'create_content' | 'edit_own_content' | 'manage_settings') => ({
    allowed: mocks.permissions[action],
    reason: '',
  }),
}));

vi.mock('@/store/tool', () => ({
  useToolStore: mocks.useToolStore,
}));

vi.mock('@/store/tool/selectors', () => ({
  agentSkillsSelectors: {
    getAgentSkills: (state: typeof mocks.toolState) => state.agentSkillListMap.all || [],
  },
  builtinToolSelectors: {
    isBuiltinToolInstalled:
      (identifier: string) =>
      (state: typeof mocks.toolState): boolean =>
        state.installedBuiltinIds.includes(identifier),
  },
}));

vi.mock('@/store/tool/slices/connector', () => ({
  connectorSelectors: {
    connectorByIdentifier:
      (identifier: string) =>
      (state: typeof mocks.toolState): (typeof mocks.toolState.connectors)[number] | undefined =>
        state.connectors.find((connector) => connector.identifier === identifier),
  },
}));

// Mock the real selector to avoid pulling its `toolAvailability` → `skillFilters`
// → `@northcx/const` (isDesktop) transitive imports into the unit env; mirror
// the real installed-plugin lookup behaviour against the mocked tool state.
vi.mock('@/store/tool/slices/plugin/selectors', () => ({
  pluginSelectors: {
    getInstalledPluginById:
      (identifier: string) =>
      (
        state: typeof mocks.toolState,
      ): (typeof mocks.toolState.installedPlugins)[number] | undefined =>
        state.installedPlugins.find((plugin) => plugin.identifier === identifier),
  },
}));

vi.mock('@/store/user', () => ({
  useUserStore<T>(selector: (state: typeof mocks.userState) => T): T {
    return selector(mocks.userState);
  },
}));

vi.mock('@/store/user/selectors', () => ({
  userProfileSelectors: {
    userId: (state: typeof mocks.userState) => state.userId,
  },
}));

describe('SkillDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.permissions.create_content = true;
    mocks.permissions.edit_own_content = true;
    mocks.permissions.manage_settings = true;
    mocks.toolState.connectors = [];
    mocks.toolState.installedBuiltinIds = [];
    mocks.toolState.installedPlugins = [];
  });

  it.each([true, false])(
    'shows no library install action on a bundled skill detail (previously installed: %s)',
    (installed) => {
      const identifier = 'northcx-artifacts';
      mocks.toolState.installedBuiltinIds = installed ? [identifier] : [];
      render(<SkillDetail identifier={identifier} type="builtin-skill" />);
      expect(screen.getByText(identifier)).toBeInTheDocument();
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    },
  );

  it('offers a Configure migration action for an un-migrated legacy custom MCP', async () => {
    // Legacy `user_installed_plugins` custom MCP with an mcp config but no
    // matching `user_connectors` row → the panel should surface the migration
    // entry instead of the dead-end "no configurable permissions" copy.
    mocks.toolState.installedPlugins = [
      {
        customParams: { mcp: { type: 'http', url: 'https://mcp.example.com' } },
        identifier: 'my-mcp',
        type: 'customPlugin',
      },
    ];

    render(<SkillDetail identifier="my-mcp" type="mcp-connector" />);

    expect(await screen.findByRole('button', { name: 'Configure' })).toBeEnabled();
    expect(
      screen.getByText(
        'This connector still uses the legacy plugin format. Configure it to finish upgrading, then manage its tool permissions here.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('This skill does not expose configurable tool permissions.'),
    ).not.toBeInTheDocument();
  });

  it('offers the migration action instead of projection refresh for a legacy marketplace MCP', async () => {
    mocks.toolState.connectors = [
      {
        id: 'projection',
        identifier: 'market-mcp',
      },
    ];
    mocks.toolState.installedPlugins = [
      {
        customParams: { mcp: { type: 'http', url: 'https://mcp.example.com' } },
        identifier: 'market-mcp',
        type: 'plugin',
      },
    ];

    render(<SkillDetail identifier="market-mcp" type="plugin" />);

    expect(await screen.findByRole('button', { name: 'Configure' })).toBeEnabled();
    expect(
      screen.getByText(
        'This connector still uses the legacy plugin format. Configure it to finish upgrading, then manage its tool permissions here.',
      ),
    ).toBeInTheDocument();
  });

  it('loads the agents’ connectors when an agent connector’s detail is opened by link', () => {
    render(<SkillDetail identifier="row-1" type="agent-connector" />);

    expect(mocks.toolState.useFetchAgentBoundConnectors).toHaveBeenCalledWith(true);
    expect(screen.getByTestId('connector-detail')).toHaveTextContent('row-1');
  });

  it('leaves the agent connector query disabled for other details', () => {
    render(<SkillDetail identifier="agent-skill-1" type="agent-skill" />);

    expect(mocks.toolState.useFetchAgentBoundConnectors).toHaveBeenCalledWith(false);
  });
});
