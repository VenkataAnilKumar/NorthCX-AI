import { beforeEach, describe, expect, it, vi } from 'vitest';

import { lambdaClient } from '@/libs/trpc/client';

import { useToolStore } from '../../store';
import { initialConnectorState } from './initialState';
import type { ConnectorWithTools } from './types';

vi.mock('@/libs/trpc/client', () => ({
  lambdaClient: {
    connector: {
      list: { query: vi.fn().mockResolvedValue([]) },
      syncTools: { mutate: vi.fn() },
      syncToolsFromClientById: { mutate: vi.fn() },
    },
  },
}));

const cloudConnector = {
  id: 'c1',
  identifier: 'market-mcp',
  isEnabled: true,
  mcpConnectionType: 'cloud',
  mcpServerUrl: null,
  metadata: { marketplaceInstalled: true },
  sourceType: 'marketplace',
  status: 'connected',
  tools: [],
} as unknown as ConnectorWithTools;

describe('syncConnectorTools for a connector the removed marketplace hosted', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useToolStore.setState({ ...initialConnectorState, connectors: [cloudConnector] });
  });

  it('says how to replace the connector and keeps its stored tools', async () => {
    await expect(useToolStore.getState().syncConnectorTools('c1')).rejects.toThrow(
      'Add it again by its own MCP server address in Settings > Connectors',
    );

    expect(lambdaClient.connector.syncTools.mutate).not.toHaveBeenCalled();
    expect(lambdaClient.connector.syncToolsFromClientById.mutate).not.toHaveBeenCalled();
    expect(useToolStore.getState().connectorSyncing.c1).toBe(false);
  });

  it('syncs any other connector on the server', async () => {
    useToolStore.setState({
      connectors: [{ ...cloudConnector, mcpConnectionType: 'http', mcpServerUrl: 'https://x.dev' }],
    });

    await useToolStore.getState().syncConnectorTools('c1');

    expect(lambdaClient.connector.syncTools.mutate).toHaveBeenCalledWith({ id: 'c1' });
  });
});
