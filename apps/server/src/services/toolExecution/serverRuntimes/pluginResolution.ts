import { builtinTools } from '@northcx/builtin-tools';
import { getConnectorCatalog } from '@northcx/const';

import type { ConnectorModel } from '@/database/models/connector';
import type { PluginModel } from '@/database/models/plugin';

import type { ToolExecutionResult } from '../types';

/**
 * Whether a plugin id an agent-editing tool is about to pin resolves to tools
 * the runtime can actually load:
 *
 * - `loadable`: a builtin, an enabled and connected connector, or an installed
 *   plugin whose manifest lists its APIs.
 * - `not-connected`: an official integration or a user connector that exists
 *   but is disabled / not connected, so it contributes no tools yet.
 * - `no-tools`: installed, but the manifest has no API list, so the tool pool
 *   drops it on every run (e.g. a custom MCP behind OAuth that was never
 *   connected).
 * - `unknown`: nothing by that id; `suggestions` holds near matches such as
 *   `tg-mcp` for `tg_mcp`.
 */
export type PluginResolution =
  | { source: 'builtin' | 'connector' | 'installed'; status: 'loadable' }
  | { status: 'no-tools' }
  | { status: 'not-connected' }
  | { status: 'unknown'; suggestions: string[] };

export interface PluginResolverDeps {
  connectorModel: Pick<ConnectorModel, 'queryAvailableForAgent'>;
  pluginModel: Pick<PluginModel, 'findById' | 'query'>;
}

const catalogIdentifiers = (): string[] =>
  getConnectorCatalog({ composio: true, northcx: true }).map((item) =>
    item.type === 'northcx' ? item.provider.id : item.serverType.identifier,
  );

/** Mirrors the tool pool's validity check, which drops manifests without an `api` array. */
export const hasLoadableApis = (manifest: unknown): boolean =>
  Array.isArray((manifest as { api?: unknown } | null | undefined)?.api);

const normalize = (id: string) => id.toLowerCase().replaceAll(/[\s_.]+/g, '-');

/** A connector contributes tools only once it is enabled and connected. */
const connectorResolution = (connector: {
  isEnabled: boolean;
  status: string;
}): PluginResolution =>
  connector.isEnabled && connector.status === 'connected'
    ? { source: 'connector', status: 'loadable' }
    : { status: 'not-connected' };

export const resolvePluginIdentifier = async (
  identifier: string,
  deps: PluginResolverDeps,
  options: { agentId?: string } = {},
): Promise<PluginResolution> => {
  if (builtinTools.some((tool) => tool.identifier === identifier))
    return { source: 'builtin', status: 'loadable' };

  // A connector shadows a same-named installed plugin, but only once it is
  // enabled and connected — a disabled or disconnected row contributes no tools.
  // Checked against what the target agent loads in its own conversation, so an
  // owner's private connector counts on their private agent: no topic is
  // involved in editing a configuration.
  // An MCP connector may have several rows the agent loads, each its own tool
  // set (the shared one and its owner's private one): any usable one serves.
  const connectors = await deps.connectorModel.queryAvailableForAgent(options.agentId);
  const matching = connectors.filter((c) => c.identifier === identifier);
  if (matching.length > 0)
    return (
      matching.map(connectorResolution).find((resolution) => resolution.status === 'loadable') ??
      connectorResolution(matching[0])
    );

  const installed = await deps.pluginModel.findById(identifier);
  if (installed) {
    return hasLoadableApis(installed.manifest)
      ? { source: 'installed', status: 'loadable' }
      : { status: 'no-tools' };
  }

  const catalog = catalogIdentifiers();
  if (catalog.includes(identifier)) return { status: 'not-connected' };

  const installedIds = (await deps.pluginModel.query()).map((p) => p.identifier);
  const target = normalize(identifier);
  const suggestions = [
    ...new Set([...connectors.map((c) => c.identifier), ...installedIds, ...catalog]),
  ].filter((id) => normalize(id) === target);

  return { status: 'unknown', suggestions };
};

/** The failure returned instead of pinning an id that would load no tools. */
export const unresolvablePluginResult = (
  identifier: string,
  resolution: Exclude<PluginResolution, { status: 'loadable' }>,
): ToolExecutionResult => {
  if (resolution.status === 'no-tools') {
    return {
      content: `Plugin "${identifier}" is installed but exposes no tools, so enabling it would not make any tool available. Its manifest has no API list — an MCP server that needs OAuth must be connected by the user in Settings → Connectors first. Nothing was changed.`,
      error: { message: 'Plugin has no loadable tools', type: 'PluginHasNoTools' },
      success: false,
    };
  }

  if (resolution.status === 'not-connected') {
    return {
      content: `"${identifier}" is an integration that is not connected (or is disabled), so it provides no tools yet. Ask the user to connect it in Settings → Connectors, then enable it. Nothing was changed.`,
      error: { message: 'Integration is not connected', type: 'PluginNotConnected' },
      success: false,
    };
  }

  const hint =
    resolution.suggestions.length > 0
      ? ` Did you mean: ${resolution.suggestions.map((id) => `"${id}"`).join(', ')}?`
      : ' Use an exact identifier from the available plugins or connectors, or ask the user to add the MCP server in Settings → Connectors first.';

  return {
    content: `No builtin tool, connector or installed plugin has the identifier "${identifier}".${hint} Nothing was changed.`,
    error: { message: 'Unknown plugin identifier', type: 'PluginNotFound' },
    success: false,
  };
};
