import { builtinTools } from '@northcx/builtin-tools';
import { COMPOSIO_APP_TYPES } from '@northcx/const';
import type { AvailablePluginInfo, OfficialToolItem } from '@northcx/context-engine';

import type { ContextFactRequest } from './types';

const connectorApps = (features: ContextFactRequest['features']) =>
  features.composio ? COMPOSIO_APP_TYPES : [];

/**
 * Tools that only make sense for the agent they ship with; never offered as
 * something to create a new agent with.
 */
const INTERNAL_TOOLS = new Set([
  'northcx-agent-management',
  'northcx-agent-builder',
  'northcx-group-agent-builder',
  'northcx-page-agent',
]);

/**
 * The official tool catalog as the agent / group builder prompt lists it:
 * every visible builtin (connectors rendered through their canonical owner)
 * with whether the user still has it installed, then every connector this
 * deployment offers with its connection status.
 */
export const listOfficialTools = (params: {
  connectedConnectorIds: Set<string>;
  enabledPlugins: string[];
  features: ContextFactRequest['features'];
  /** Builtins the user removed; listed but not installed, so the builder does not pin them. */
  uninstalledBuiltinIds?: Set<string>;
}): OfficialToolItem[] => {
  const { connectedConnectorIds, enabledPlugins, features, uninstalledBuiltinIds } = params;
  const apps = connectorApps(features);
  const connectorIdentifiers = new Set(apps.map((app) => app.identifier));
  const officialTools: OfficialToolItem[] = [];

  for (const tool of builtinTools) {
    if (tool.hidden) continue;
    if (connectorIdentifiers.has(tool.identifier)) continue;
    officialTools.push({
      description: tool.manifest?.meta?.description,
      enabled: enabledPlugins.includes(tool.identifier),
      identifier: tool.identifier,
      installed: !uninstalledBuiltinIds?.has(tool.identifier),
      name: tool.manifest?.meta?.title || tool.identifier,
      type: 'builtin',
    });
  }

  for (const app of apps) {
    officialTools.push({
      description: `NorthCX Mcp Server: ${app.label}`,
      enabled: enabledPlugins.includes(app.identifier),
      identifier: app.identifier,
      installed: connectedConnectorIds.has(app.identifier),
      name: app.label,
      type: 'composio',
    });
  }

  return officialTools;
};

/**
 * Plugins the agent-management tool may attach to a new agent: every builtin
 * except the internal ones (hidden builtins included — web browsing and the
 * sandbox are real capabilities), plus the connector catalog.
 */
export const listAvailablePlugins = (
  features: ContextFactRequest['features'],
): AvailablePluginInfo[] => {
  const apps = connectorApps(features);
  const connectorIdentifiers = new Set(apps.map((app) => app.identifier));
  const plugins: AvailablePluginInfo[] = [];

  for (const tool of builtinTools) {
    if (connectorIdentifiers.has(tool.identifier) || INTERNAL_TOOLS.has(tool.identifier)) continue;
    plugins.push({
      description: tool.manifest?.meta?.description,
      identifier: tool.identifier,
      name: tool.manifest?.meta?.title || tool.identifier,
      type: 'builtin',
    });
  }

  for (const app of apps) {
    plugins.push({
      description: app.description,
      identifier: app.identifier,
      name: app.label,
      type: 'composio',
    });
  }

  return plugins;
};
