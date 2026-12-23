import { cacheScope } from '@/libs/replica';
import { errorInScope } from '@/utils/connectorActionError';

import { type ToolStoreState } from '../../initialState';
import { type NorthCXSkillServer } from './types';
import { NorthCXSkillStatus } from './types';

/**
 * NorthCX Skill Store Selectors
 */
export const northcxSkillStoreSelectors = {
  /**
   * Get all NorthCX Skill server identifiers as a set
   */
  getAllServerIdentifiers: (s: ToolStoreState): Set<string> => {
    const servers = s.northcxSkillServers || [];
    return new Set(servers.map((server) => server.identifier));
  },

  /**
   * Get all available tools from all connected servers
   */
  getAllTools: (s: ToolStoreState) => {
    const connectedServers = northcxSkillStoreSelectors.getConnectedServers(s);
    return connectedServers.flatMap((server) =>
      (server.tools || []).map((tool) => ({
        ...tool,
        provider: server.identifier,
      })),
    );
  },

  /**
   * Get all connected servers
   */
  getConnectedServers: (s: ToolStoreState): NorthCXSkillServer[] =>
    (s.northcxSkillServers || []).filter(
      (server) => server.status === NorthCXSkillStatus.CONNECTED,
    ),

  /**
   * Get server by identifier
   * @param identifier - Provider identifier (e.g., 'linear')
   */
  getServerByIdentifier: (identifier: string) => (s: ToolStoreState) =>
    s.northcxSkillServers?.find((server) => server.identifier === identifier),

  getServerError: (identifier: string) => (s: ToolStoreState) =>
    errorInScope(s.northcxSkillErrors?.[identifier], cacheScope.get()),

  /**
   * Get all NorthCX Skill servers
   */
  getServers: (s: ToolStoreState): NorthCXSkillServer[] => s.northcxSkillServers || [],

  /**
   * Check if the given identifier is a NorthCX Skill server
   * @param identifier - Provider identifier (e.g., 'linear')
   */
  isNorthCXSkillServer:
    (identifier: string) =>
    (s: ToolStoreState): boolean => {
      const servers = s.northcxSkillServers || [];
      return servers.some((server) => server.identifier === identifier);
    },

  /**
   * Check if a server is loading
   * @param identifier - Provider identifier (e.g., 'linear')
   */
  isServerLoading: (identifier: string) => (s: ToolStoreState) =>
    s.northcxSkillLoadingIds?.has(identifier) || false,

  /**
   * Check if a tool is currently executing
   */
  isToolExecuting: (provider: string, toolName: string) => (s: ToolStoreState) => {
    const toolId = `${provider}:${toolName}`;
    return s.northcxSkillExecutingToolIds?.has(toolId) || false;
  },

  /**
   * Get all NorthCX Skill tools as NorthCXTool format for agent use
   * Converts NorthCX Skill tools into the format expected by ToolNameResolver
   */
  northcxSkillAsNorthCXTools: (s: ToolStoreState) => {
    const servers = s.northcxSkillServers || [];
    const tools: any[] = [];

    for (const server of servers) {
      if (!server.tools || server.status !== NorthCXSkillStatus.CONNECTED) continue;

      const apis = server.tools.map((tool) => ({
        description: tool.description || '',
        name: tool.name,
        parameters: tool.inputSchema || {},
      }));

      if (apis.length > 0) {
        tools.push({
          identifier: server.identifier,
          manifest: {
            api: apis,
            author: 'NorthCX Market',
            identifier: server.identifier,
            meta: {
              avatar: server.icon || '🔗',
              description: `NorthCX Skill: ${server.name}`,
              tags: ['northcx-skill', server.identifier],
              title: server.name,
            },
            type: 'builtin',
            version: '1.0.0',
          },
          type: 'plugin',
        });
      }
    }

    return tools;
  },

  /**
   * Get metadata list for all connected NorthCX Skill servers
   * Used by toolSelectors.metaList for unified tool metadata resolution
   */
  metaList: (s: ToolStoreState) => {
    const servers = s.northcxSkillServers || [];

    return servers
      .filter((server) => server.status === NorthCXSkillStatus.CONNECTED)
      .map((server) => ({
        identifier: server.identifier,
        meta: {
          avatar: server.icon || '🔗',
          description: `NorthCX Skill: ${server.name}`,
          title: server.name,
        },
      }));
  },
};
