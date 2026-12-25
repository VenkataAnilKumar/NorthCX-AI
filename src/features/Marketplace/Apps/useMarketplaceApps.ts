import { CLI_CONNECTORS, OFFICIAL_MCP_SERVERS } from '@northcx/const';
import isEqual from 'fast-deep-equal';

import { useFeishuCliConnection } from '@/features/Connectors/FeishuCliConnect';
import { buildIntegrationItems } from '@/features/Settings/skill/features/connectorSections';
import { serverConfigSelectors, useServerConfigStore } from '@/store/serverConfig';
import { useToolStore } from '@/store/tool';
import { composioStoreSelectors, northcxSkillStoreSelectors } from '@/store/tool/selectors';
import { ComposioServerStatus } from '@/store/tool/slices/composioStore';
import { connectorSelectors } from '@/store/tool/slices/connector/selectors';
import { NorthCXSkillStatus } from '@/store/tool/slices/northcxSkillStore/types';

import { buildMarketplaceApps } from './catalog';

export const useMarketplaceApps = () => {
  const configReady = useServerConfigStore((s) => s.serverConfigInit);
  const northcx = useServerConfigStore(serverConfigSelectors.enableNorthCXSkill);
  const composio = useServerConfigStore(serverConfigSelectors.enableComposio);

  const useComposio = useToolStore((s) => s.useFetchUserComposioConnections);
  const useNorthCX = useToolStore((s) => s.useFetchNorthCXSkillConnections);
  const composioSync = useComposio(composio);
  const northcxSync = useNorthCX(northcx);
  const composioServers = useToolStore(composioStoreSelectors.getServers, isEqual);
  const northcxServers = useToolStore(northcxSkillStoreSelectors.getServers, isEqual);
  const activeComposioIds = new Set(
    composioServers
      .filter((s) => s.status === ComposioServerStatus.ACTIVE)
      .map((s) => s.identifier),
  );
  const activeNorthCXIds = new Set(
    northcxServers
      .filter((s) => s.status === NorthCXSkillStatus.CONNECTED)
      .map((s) => s.identifier),
  );
  const connectors = useToolStore(connectorSelectors.connectorList, isEqual);
  const connectedOfficialIds = new Set(
    connectors
      .filter((c) => c.status === 'connected' && c.visibility !== 'private')
      .map((c) => c.identifier),
  );
  // Feishu is personal: read where it stands also from a workspace.
  const feishu = useFeishuCliConnection(configReady);
  const tools = buildIntegrationItems({
    connectorAvailability: { composio, northcx },
    isComposioActive: (id) => activeComposioIds.has(id),
    isNorthCXConnected: (id) => activeNorthCXIds.has(id),
  });
  const apps = buildMarketplaceApps({
    cliConnectors: CLI_CONNECTORS,
    isCliConnectorConnected: (id) => id === 'feishu' && feishu.state === 'connected',
    isToolConnected: (tool) =>
      tool.type === 'northcx'
        ? activeNorthCXIds.has(tool.provider.id)
        : activeComposioIds.has(tool.serverType.identifier),
    isOfficialMcpConnected: (id) => connectedOfficialIds.has(id),
    officialMcpServers: OFFICIAL_MCP_SERVERS,
    tools,
  });
  const syncs = [...(northcx ? [northcxSync] : []), ...(composio ? [composioSync] : [])];
  const error = syncs.find((s) => s.error)?.error;
  const retry = () => {
    for (const sync of syncs) void sync.revalidate();
  };
  return {
    apps,
    composioServers,
    error,
    northcxServers,
    northcxEnabled: northcx,
    retry,
    loading: !configReady,
    refreshing: syncs.some((s) => s.isValidating),
    toolSync: { composio: composioSync, northcx: northcxSync },
  };
};
