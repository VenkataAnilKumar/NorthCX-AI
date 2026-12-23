import type { ToolManifest } from '@northcx/types';
import debug from 'debug';

const log = debug('northcx-mcp:cloudManifest');

/**
 * Build manifest for cloud MCP connection from market data
 */
export const buildCloudMcpManifest = (params: {
  data: any;
  plugin: { description?: string; icon?: string; identifier: string };
}): ToolManifest => {
  const { data, plugin } = params;

  log('Using cloud connection, building manifest from market data');

  // Get tools (MCP format) or api (NorthCX format) from data
  const mcpTools = data.tools;
  const northcxChatApi = data.api;

  // If MCP format tools, need to convert to NorthCX api format
  // MCP: { name, description, inputSchema }
  // NorthCX: { name, description, parameters }
  let apiArray: any[] = [];

  // An empty `api` next to a populated `tools` list is no tool list of its own
  if (Array.isArray(northcxChatApi) && northcxChatApi.length > 0) {
    // Already in NorthCX format, use directly
    apiArray = northcxChatApi;
    log('[Cloud MCP] Using existing NorthCX API format');
  } else if (mcpTools && Array.isArray(mcpTools)) {
    // Convert MCP tools format to NorthCX api format. The approval a tool
    // asks for carries over, as it does from the NorthCX format.
    apiArray = mcpTools.map((tool: any) => ({
      description: tool.description || '',
      ...(tool.humanIntervention === undefined
        ? {}
        : { humanIntervention: tool.humanIntervention }),
      name: tool.name,
      parameters: tool.inputSchema || {},
    }));
    log('[Cloud MCP] Converted %d MCP tools to NorthCX API format', apiArray.length);
  } else {
    console.warn('[Cloud MCP] No tools or api found in manifest data');
  }

  // Build complete manifest
  const manifest: ToolManifest = {
    api: apiArray,
    author: data.author?.name || data.author || '',
    createAt: data.createdAt || new Date().toISOString(),
    homepage: data.homepage || '',
    identifier: plugin.identifier,
    manifest: data.manifestUrl || '',
    meta: {
      avatar: data.icon || plugin.icon,
      description: plugin.description || data.description,
      tags: data.tags || [],
      title: data.name || plugin.identifier,
    },
    name: data.name || plugin.identifier,
    type: 'mcp',
    version: data.version,
  } as unknown as ToolManifest;

  log('[Cloud MCP] Final manifest built:', {
    apiCount: manifest.api?.length,
    identifier: manifest.identifier,
    version: manifest.version,
  });

  return manifest;
};

/**
 * A cloud server's tools as `connector.syncToolsFromClientById` stores them.
 * The manifest's `humanIntervention` carries over, so a tool the market marks
 * `required` / `always` is synced as needing approval.
 */
export const cloudManifestTools = (manifest: ToolManifest) =>
  (manifest.api ?? []).map((api) => ({
    description: api.description,
    humanIntervention: api.humanIntervention,
    inputSchema: api.parameters as Record<string, unknown>,
    toolName: api.name,
  }));
