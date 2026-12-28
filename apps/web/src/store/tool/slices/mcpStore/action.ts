import { hasCallableMcpEndpoint } from '@northcx/const';
import { type ToolManifest } from '@northcx/types';
import { produce } from 'immer';

import { parseStdioErrorMessage } from '@/libs/mcp/types';
import { mcpService } from '@/services/mcp';
import { type StoreSetter } from '@/store/types';
import { type McpConnectionParams } from '@/types/plugins';
import { setNamespace } from '@/utils/storeDebug';

import { type ToolStore } from '../../store';
import { type MCPStoreState } from './initialState';

const n = setNamespace('mcpStore');

// Test connection result type
export interface TestMcpConnectionResult {
  error?: string;
  /** STDIO process output logs for debugging */
  errorLog?: string;
  manifest?: ToolManifest;
  success: boolean;
}

type Setter = StoreSetter<ToolStore>;
export const createMCPPluginStoreSlice = (set: Setter, get: () => ToolStore, _api?: unknown) =>
  new PluginMCPStoreActionImpl(set, get, _api);

export class PluginMCPStoreActionImpl {
  readonly #get: () => ToolStore;
  readonly #set: Setter;

  constructor(set: Setter, get: () => ToolStore, _api?: unknown) {
    void _api;
    this.#set = set;
    this.#get = get;
  }

  testMcpConnection = async (params: McpConnectionParams): Promise<TestMcpConnectionResult> => {
    const { identifier, connection, metadata } = params;

    this.#set(
      produce((draft: MCPStoreState) => {
        draft.mcpTestLoading[identifier] = true;
        draft.mcpTestErrors[identifier] = '';
      }),
      false,
      n('testMcpConnection/start'),
    );

    try {
      let manifest: ToolManifest;

      if (connection.type === 'http') {
        if (!connection.url) {
          throw new Error('URL is required for HTTP connection');
        }

        manifest = await mcpService.getStreamableMcpServerManifest({
          auth: connection.auth,
          // Tested from where its calls will run: the bound device, or the
          // device when chosen
          boundDeviceId: connection.boundDeviceId,
          connectVia: connection.connectVia,
          headers: connection.headers,
          identifier,
          metadata,
          url: connection.url,
        });
      } else if (connection.type === 'stdio') {
        if (!connection.command) {
          throw new Error('Command is required for STDIO connection');
        }

        manifest = await mcpService.getStdioMcpServerManifest(
          {
            args: connection.args,
            boundDeviceId: connection.boundDeviceId,
            command: connection.command,
            env: connection.env,
            name: identifier,
          },
          metadata,
        );
      } else {
        throw new Error('Invalid MCP connection type');
      }

      this.#set(
        produce((draft: MCPStoreState) => {
          draft.mcpTestLoading[identifier] = false;
          delete draft.mcpTestErrors[identifier];
        }),
        false,
        n('testMcpConnection/success'),
      );

      return { manifest, success: true };
    } catch (error) {
      const rawErrorMessage = error instanceof Error ? error.message : String(error);

      // Parse STDIO error message to extract process output logs
      const { originalMessage, errorLog } = parseStdioErrorMessage(rawErrorMessage);

      // Set error state
      this.#set(
        produce((draft: MCPStoreState) => {
          draft.mcpTestLoading[identifier] = false;
          draft.mcpTestErrors[identifier] = originalMessage;
        }),
        false,
        n('testMcpConnection/error'),
      );

      return { error: originalMessage, errorLog, success: false };
    }
  };

  uninstallMCPPlugin = async (identifier: string): Promise<void> => {
    // The install's connector: every install since connectors, and the OAuth
    // credentials of older ones. Endpoint-less rows are only tool projections.
    // Best effort: with the list unavailable, match what the store already holds.
    await this.#get()
      .fetchConnectors()
      .catch(() => {});
    const connector = this.#get().connectors.find(
      (item) =>
        item.identifier === identifier &&
        item.sourceType === 'marketplace' &&
        hasCallableMcpEndpoint(item),
    );
    if (connector) await this.#get().deleteConnector(connector.id);

    // Installs made before connectors also keep a legacy plugin row; removing
    // a missing one is a no-op on the server.
    await this.#get().uninstallPlugin(identifier);
  };
}

export type PluginMCPStoreAction = Pick<PluginMCPStoreActionImpl, keyof PluginMCPStoreActionImpl>;
