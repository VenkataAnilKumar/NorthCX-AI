import type { ComposioAppType } from '@northcx/const';
import { getComposioAppByIdentifier } from '@northcx/const';

import type { ComposioServer } from '@/store/tool/slices/composioStore';
import { ComposioServerStatus } from '@/store/tool/slices/composioStore';

/** A Composio connector that still requires authorization. */
export interface PendingComposioTool extends ComposioAppType {
  /** Existing pending connection, when one has already been created. */
  server?: ComposioServer;
}

/** Inputs needed to derive pending authorization rows without reading React stores. */
export interface ResolvePendingAuthToolsInput {
  /** Whether this deployment offers Composio connectors. */
  composioEnabled: boolean;
  /** Whether the first Composio connection request has settled. */
  composioInitialized: boolean;
  /** Current Composio connection states. */
  composioServers: ComposioServer[];
  /** Active agent plugin identifiers. */
  plugins: string[];
}

/**
 * The agent's Composio connectors that still need the user's sign-in, once each
 * and in plugin order. Nothing is reported before the connections have loaded,
 * so a connected app never flashes as unauthorized.
 */
export const resolvePendingAuthTools = ({
  composioEnabled,
  composioInitialized,
  composioServers,
  plugins,
}: ResolvePendingAuthToolsInput): PendingComposioTool[] => {
  if (!composioEnabled || !composioInitialized) return [];

  return [...new Set(plugins)].flatMap((identifier) => {
    const app = getComposioAppByIdentifier(identifier);
    if (!app) return [];
    const server = composioServers.find((item) => item.identifier === identifier);
    if (server && server.status !== ComposioServerStatus.PENDING_AUTH) return [];
    return [{ ...app, server }];
  });
};
