import { type ToolManifest } from '@northcx/types';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { mcpService } from '@/services/mcp';
import type { ToolStore } from '@/store/tool/store';

import { useToolStore } from '../../store';
import { createMCPPluginStoreSlice } from './action';

vi.mock('zustand/traditional');
vi.mock('@/services/mcp', () => ({
  mcpService: { getStdioMcpServerManifest: vi.fn(), getStreamableMcpServerManifest: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
  act(() => {
    useToolStore.setState({ mcpTestErrors: {}, mcpTestLoading: {} }, false);
  });
});

describe('mcpStore actions', () => {
  describe('testMcpConnection', () => {
    const mockManifest: ToolManifest = {
      api: [],
      gateway: '',
      identifier: 'test-plugin',
      meta: {
        avatar: 'https://example.com/avatar.png',
        description: 'Test plugin',
        title: 'Test Plugin',
      },
      type: 'standalone',
      version: '1',
    };

    describe('HTTP connection', () => {
      it('should successfully test HTTP connection', async () => {
        const { result } = renderHook(() => useToolStore());

        vi.spyOn(mcpService, 'getStreamableMcpServerManifest').mockResolvedValue(mockManifest);

        let testResult;
        await act(async () => {
          testResult = await result.current.testMcpConnection({
            identifier: 'test-plugin',
            connection: {
              type: 'http',
              url: 'https://example.com/mcp',
            },
            metadata: {
              avatar: 'https://example.com/avatar.png',
              description: 'Test plugin',
            },
          });
        });

        expect(testResult).toEqual({
          success: true,
          manifest: mockManifest,
        });
        expect(result.current.mcpTestLoading['test-plugin']).toBe(false);
        expect(result.current.mcpTestErrors['test-plugin']).toBeUndefined();
      });

      it('should handle HTTP connection error', async () => {
        const { result } = renderHook(() => useToolStore());

        vi.spyOn(mcpService, 'getStreamableMcpServerManifest').mockRejectedValue(
          new Error('Connection failed'),
        );

        let testResult;
        await act(async () => {
          testResult = await result.current.testMcpConnection({
            identifier: 'test-plugin',
            connection: {
              type: 'http',
              url: 'https://example.com/mcp',
            },
          });
        });

        expect(testResult).toEqual({
          success: false,
          error: 'Connection failed',
        });
        expect(result.current.mcpTestLoading['test-plugin']).toBe(false);
        expect(result.current.mcpTestErrors['test-plugin']).toBe('Connection failed');
      });

      it('should throw error when URL is missing for HTTP connection', async () => {
        const { result } = renderHook(() => useToolStore());

        let testResult;
        await act(async () => {
          testResult = await result.current.testMcpConnection({
            identifier: 'test-plugin',
            connection: {
              type: 'http',
            } as any,
          });
        });

        expect(testResult).toEqual({
          success: false,
          error: 'URL is required for HTTP connection',
        });
      });
    });

    describe('STDIO connection', () => {
      it('should successfully test STDIO connection', async () => {
        const { result } = renderHook(() => useToolStore());

        vi.spyOn(mcpService, 'getStdioMcpServerManifest').mockResolvedValue(mockManifest);

        let testResult;
        await act(async () => {
          testResult = await result.current.testMcpConnection({
            identifier: 'test-plugin',
            connection: {
              type: 'stdio',
              command: 'node',
              args: ['server.js'],
            },
          });
        });

        expect(testResult).toEqual({
          success: true,
          manifest: mockManifest,
        });
        expect(result.current.mcpTestLoading['test-plugin']).toBe(false);
      });

      it('should handle STDIO connection error', async () => {
        const { result } = renderHook(() => useToolStore());

        vi.spyOn(mcpService, 'getStdioMcpServerManifest').mockRejectedValue(
          new Error('Command not found'),
        );

        let testResult;
        await act(async () => {
          testResult = await result.current.testMcpConnection({
            identifier: 'test-plugin',
            connection: {
              type: 'stdio',
              command: 'invalid-command',
            },
          });
        });

        expect(testResult).toEqual({
          success: false,
          error: 'Command not found',
        });
        expect(result.current.mcpTestErrors['test-plugin']).toBe('Command not found');
      });

      it('should throw error when command is missing for STDIO connection', async () => {
        const { result } = renderHook(() => useToolStore());

        let testResult;
        await act(async () => {
          testResult = await result.current.testMcpConnection({
            identifier: 'test-plugin',
            connection: {
              type: 'stdio',
            } as any,
          });
        });

        expect(testResult).toEqual({
          success: false,
          error: 'Command is required for STDIO connection',
        });
      });
    });

    it('should handle invalid connection type', async () => {
      const { result } = renderHook(() => useToolStore());

      let testResult;
      await act(async () => {
        testResult = await result.current.testMcpConnection({
          identifier: 'test-plugin',
          connection: {
            type: 'invalid' as any,
          },
        });
      });

      expect(testResult).toEqual({
        success: false,
        error: 'Invalid MCP connection type',
      });
    });
  });
});

describe('uninstallMCPPlugin', () => {
  let state: ToolStore;
  let actions: ReturnType<typeof createMCPPluginStoreSlice>;
  /** Whether the server holds the connector of the earlier install. */
  let stored: boolean;
  const connected = () => ({
    id: 'connector-1',
    identifier: 'market-mcp',
    mcpConnectionType: 'http',
    mcpServerUrl: 'https://oauth.example/mcp',
    metadata: null,
    sourceType: 'marketplace',
  });

  beforeEach(() => {
    stored = false;
    state = {
      connectors: [],
      deleteConnector: vi.fn().mockResolvedValue(undefined),
      fetchConnectors: vi.fn(async () => {
        state.connectors = stored ? [connected() as never] : [];
      }),
      uninstallPlugin: vi.fn().mockResolvedValue(undefined),
    } as unknown as ToolStore;
    actions = createMCPPluginStoreSlice(
      () => {},
      () => state,
    );
  });

  it('removes the server-held marketplace credential when uninstalling', async () => {
    stored = true;
    await actions.uninstallMCPPlugin('market-mcp');
    expect(state.deleteConnector).toHaveBeenCalledWith('connector-1');
    expect(state.uninstallPlugin).toHaveBeenCalledWith('market-mcp');
  });

  it('still removes the legacy row when the connector list cannot load', async () => {
    vi.mocked(state.fetchConnectors).mockRejectedValueOnce(new Error('Connector API unavailable'));
    await actions.uninstallMCPPlugin('market-mcp');
    expect(state.deleteConnector).not.toHaveBeenCalled();
    expect(state.uninstallPlugin).toHaveBeenCalledWith('market-mcp');
  });

  it('removes a connector-only install', async () => {
    vi.mocked(state.fetchConnectors).mockImplementationOnce(async () => {
      state.connectors = [
        { ...connected(), metadata: { marketplaceInstalled: true }, mcpConnectionType: 'cloud' },
      ] as never;
    });
    await actions.uninstallMCPPlugin('market-mcp');
    expect(state.deleteConnector).toHaveBeenCalledWith('connector-1');
    expect(state.uninstallPlugin).toHaveBeenCalledWith('market-mcp');
  });

  it('keeps an endpoint-less marketplace tool projection', async () => {
    vi.mocked(state.fetchConnectors).mockImplementationOnce(async () => {
      state.connectors = [{ ...connected(), mcpConnectionType: null, mcpServerUrl: null }] as never;
    });
    await actions.uninstallMCPPlugin('market-mcp');
    expect(state.deleteConnector).not.toHaveBeenCalled();
  });
});
