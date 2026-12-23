'use client';

import { cx } from '@lobehub/ui';
import { getConnectorCatalog } from '@northcx/const';
import isEqual from 'fast-deep-equal';
import { memo, useCallback, useMemo } from 'react';

import { SkillListVariantProvider } from '@/features/Settings/skill/features/SkillListRow';
import {
  createComposioSkillDetailModal,
  createNorthCXSkillDetailModal,
} from '@/features/SkillStore/SkillDetail';
import { serverConfigSelectors, useServerConfigStore } from '@/store/serverConfig';
import { useToolStore } from '@/store/tool';
import { composioStoreSelectors, northcxSkillStoreSelectors } from '@/store/tool/selectors';
import { ComposioServerStatus } from '@/store/tool/slices/composioStore';
import { NorthCXSkillStatus } from '@/store/tool/slices/northcxSkillStore/types';

import Empty from '../Empty';
import { gridStyles } from '../style';
import WantMoreSkills from '../WantMoreSkills';
import Item from './Item';

interface NorthCXListProps {
  keywords: string;
}

export const NorthCXList = memo<NorthCXListProps>(({ keywords }) => {
  const isNorthCXSkillEnabled = useServerConfigStore(serverConfigSelectors.enableNorthCXSkill);
  const isComposioEnabled = useServerConfigStore(serverConfigSelectors.enableComposio);
  const allNorthCXSkillServers = useToolStore(northcxSkillStoreSelectors.getServers, isEqual);
  const allComposioServers = useToolStore(composioStoreSelectors.getServers, isEqual);

  const [useFetchNorthCXSkillConnections, useFetchUserComposioConnections] = useToolStore((s) => [
    s.useFetchNorthCXSkillConnections,
    s.useFetchUserComposioConnections,
  ]);

  useFetchNorthCXSkillConnections(isNorthCXSkillEnabled);
  useFetchUserComposioConnections(isComposioEnabled);

  const getNorthCXSkillServerByProvider = useCallback(
    (providerId: string) => {
      return allNorthCXSkillServers.find((server) => server.identifier === providerId);
    },
    [allNorthCXSkillServers],
  );

  const getComposioServerByIdentifier = useCallback(
    (identifier: string) => {
      return allComposioServers.find((server) => server.identifier === identifier);
    },
    [allComposioServers],
  );

  const filteredItems = useMemo(() => {
    const items = getConnectorCatalog({
      composio: isComposioEnabled,
      northcx: isNorthCXSkillEnabled,
    });

    // Filter by keywords
    const lowerKeywords = keywords.toLowerCase().trim();
    if (!lowerKeywords) return items;

    return items.filter((item) => {
      const label = item.type === 'northcx' ? item.provider.label : item.serverType.label;
      return label.toLowerCase().includes(lowerKeywords);
    });
  }, [keywords, isNorthCXSkillEnabled, isComposioEnabled]);

  const hasSearchKeywords = Boolean(keywords && keywords.trim());

  if (filteredItems.length === 0) return <Empty search={hasSearchKeywords} />;

  return (
    // Same Codex-style rows as the Connectors page: borderless, icon first, `+` / `⋯` last.
    <SkillListVariantProvider value={'page'}>
      <div className={cx(gridStyles.grid, gridStyles.rows)}>
        {filteredItems.map((item) => {
          if (item.type === 'northcx') {
            const server = getNorthCXSkillServerByProvider(item.provider.id);
            const isConnected = server?.status === NorthCXSkillStatus.CONNECTED;
            return (
              <Item
                description={item.provider.description}
                icon={item.provider.icon}
                identifier={item.provider.id}
                isConnected={isConnected}
                key={item.provider.id}
                label={item.provider.label}
                type="northcx"
                onOpenDetail={() => createNorthCXSkillDetailModal({ identifier: item.provider.id })}
              />
            );
          }
          const server = getComposioServerByIdentifier(item.serverType.identifier);
          const isConnected = server?.status === ComposioServerStatus.ACTIVE;
          return (
            <Item
              description={item.serverType.description}
              icon={item.serverType.icon}
              identifier={item.serverType.identifier}
              isConnected={isConnected}
              key={item.serverType.identifier}
              label={item.serverType.label}
              serverName={item.serverType.appSlug}
              type="composio"
              onOpenDetail={() =>
                createComposioSkillDetailModal({
                  identifier: item.serverType.identifier,
                  serverName: item.serverType.appSlug,
                })
              }
            />
          );
        })}
      </div>
      <WantMoreSkills />
    </SkillListVariantProvider>
  );
});

NorthCXList.displayName = 'NorthCXList';

export default NorthCXList;
