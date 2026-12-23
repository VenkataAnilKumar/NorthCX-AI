import { getNorthCXSkillProviderById } from '@northcx/const';

import { serverConfigSelectors, useServerConfigStore } from '@/store/serverConfig';
import { useToolStore } from '@/store/tool';
import { northcxSkillStoreSelectors } from '@/store/tool/selectors';
import { NorthCXSkillStatus } from '@/store/tool/slices/northcxSkillStore/types';

import type { ConnectorPageId } from './connectorPage';

/**
 * The user's own connector account on a connector page. It is a separate
 * authorization from the integration on the same page: this one lets agents
 * call the provider's tools. `available` is false on a deployment without
 * NorthCX connectors, where only the integration half applies.
 */
export const useConnectorConnection = (identifier: ConnectorPageId) => {
  const available = useServerConfigStore(serverConfigSelectors.enableNorthCXSkill);
  const useFetchConnections = useToolStore((s) => s.useFetchNorthCXSkillConnections);
  const { error, isLoading, mutate } = useFetchConnections(available);
  const server = useToolStore(northcxSkillStoreSelectors.getServerByIdentifier(identifier));

  return {
    available,
    connected: available && server?.status === NorthCXSkillStatus.CONNECTED,
    error: available ? error : undefined,
    isInitialLoading: available && isLoading,
    provider: getNorthCXSkillProviderById(identifier),
    retry: () => void mutate(),
    server,
  };
};
