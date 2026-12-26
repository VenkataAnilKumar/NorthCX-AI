'use client';

import { Button, Center, Empty } from '@lobehub/ui';
import { SkillsIcon } from '@lobehub/ui/icons';
import { media } from '@lobehub/ui/stylex/media.stylex';
import type { ConnectorVisibility } from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import isEqual from 'fast-deep-equal';
import { LockIcon, SearchX } from 'lucide-react';
import type React from 'react';
import { memo, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import AsyncError from '@/components/AsyncError';
import { SkeletonList } from '@/components/Skeleton/NavPanel/List';
import { useFetchInstalledPlugins } from '@/hooks/useFetchInstalledPlugins';
import { serverConfigSelectors, useServerConfigStore } from '@/store/serverConfig';
import { useToolStore } from '@/store/tool';
import {
  agentSkillsSelectors,
  composioStoreSelectors,
  northcxSkillStoreSelectors,
  pluginSelectors,
} from '@/store/tool/selectors';
import { ComposioServerStatus } from '@/store/tool/slices/composioStore';
import {
  connectorSelectors,
  isInConnectorTab,
  isIntegrationInConnectorTab,
} from '@/store/tool/slices/connector';
import type { ConnectorWithTools } from '@/store/tool/slices/connector/types';
import { NorthCXSkillStatus } from '@/store/tool/slices/northcxSkillStore/types';
import { type NorthCXToolType } from '@/types/tool/tool';

import AgentConnectorItem from './AgentConnectorItem';
import AgentSkillItem from './AgentSkillItem';
import ComposioSkillItem from './ComposioSkillItem';
import { AccountsNeedReauth, countAccountsNeedingReauth } from './ConnectorRowFeedback';
import {
  buildIntegrationItems,
  countConnectorTabItems,
  getVisibleSectionItems,
  type IntegrationItem,
  isIntegrationConnected,
  isSectionExpandable,
  matchesConnectorKeyword,
  matchesIntegrationKeyword,
  partitionByInstalled,
} from './connectorSections';
import McpSkillItem from './McpSkillItem';
import NorthCXSkillItem from './NorthCXSkillItem';
import PageSectionHeading from './PageSectionHeading';
import { privateTabState } from './privateTabState';
import type { ToolDetailType } from './SkillDetail';

const styles = stylex.create({
  container: { display: 'flex', flexDirection: 'column', gap: '2px' },
  // Page groups (the Codex Plugins catalog): a 16px heading, then a
  // two-column catalog of borderless rows; groups are separated by 32px of
  // whitespace, not rules. The rows' 12px inset plus the 16px column gap
  // leave ~40px between the two columns' content.
  // 12px + the row's 14px tile inset ≈ the Codex 24px from heading to icon tile.
  pageSection: { display: 'flex', flexDirection: 'column', gap: '12px' },
  pageSections: {
    display: 'flex',
    flexDirection: 'column',
    gap: '32px',
    paddingBlockStart: '24px',
  },
  pageGrid: {
    display: 'grid',
    gridTemplateColumns: { default: 'repeat(2, minmax(0, 1fr))', [media.lg]: 'minmax(0, 1fr)' },
    columnGap: '16px',
    rowGap: '4px',
  },
});

/** What the page header can drive in the list: re-fetch every source it shows. */
export interface SkillListHeaderContext {
  onRefresh: () => void;
  refreshing: boolean;
}

export type SkillViewMode = 'connector' | 'skill';

interface SkillListProps {
  /** Page search: filters every group by name, identifier and description. */
  keyword?: string;
  onClearKeyword?: () => void;
  onSelect: (identifier: string, type: ToolDetailType) => void;
  /** Page header above the groups. */
  renderHeader: (context: SkillListHeaderContext) => React.ReactNode;
  viewMode: SkillViewMode;
  /**
   * Workspace connector tab: `public` lists the shared pool (every catalog
   * section); `private` lists only the caller's private connectors. Unset
   * outside a workspace.
   */
  visibility?: ConnectorVisibility;
}

const SkillList = memo<SkillListProps>(
  ({ keyword, onClearKeyword, onSelect, renderHeader, viewMode, visibility }) => {
    const { t } = useTranslation('setting');
    const [expanded, setExpanded] = useState<Set<string>>(new Set());
    const [refreshing, setRefreshing] = useState(false);

    const isNorthCXSkillEnabled = useServerConfigStore(serverConfigSelectors.enableNorthCXSkill);
    const isComposioEnabled = useServerConfigStore(serverConfigSelectors.enableComposio);
    const allNorthCXSkillServers = useToolStore(northcxSkillStoreSelectors.getServers, isEqual);
    const allComposioServers = useToolStore(composioStoreSelectors.getServers, isEqual);
    const installedPluginList = useToolStore(pluginSelectors.installedPluginMetaList, isEqual);
    const marketAgentSkills = useToolStore(agentSkillsSelectors.getMarketAgentSkills, isEqual);
    const userAgentSkills = useToolStore(agentSkillsSelectors.getUserAgentSkills, isEqual);
    const allCustomConnectors = useToolStore(connectorSelectors.customConnectors, isEqual);
    const allMarketplaceConnectors = useToolStore(
      connectorSelectors.marketplaceMcpConnectors,
      isEqual,
    );
    const isConnectorsInit = useToolStore((s) => s.isConnectorsInit);
    const fetchConnectors = useToolStore((s) => s.fetchConnectors);
    // The Private tab reads only this list: keep its load's failure for Retry
    const connectorsSWR = useToolStore((s) => s.useFetchConnectors)(true);
    const allAgentBoundConnectors = useToolStore(connectorSelectors.agentBoundConnectors, isEqual);
    // What an OAuth integration's tab is decided by: its rows' visibility, and
    // which of them holds the account its actions act on
    const connectorTabRows = useToolStore(
      (s) =>
        connectorSelectors.connectorList(s).map(({ identifier, metadata, visibility }) => ({
          identifier,
          metadata: metadata?.composio ? { composio: metadata.composio } : null,
          visibility,
        })),
      isEqual,
    );
    const isAgentBoundInit = useToolStore((s) => s.isAgentBoundInit);
    const fetchAgentBoundConnectors = useToolStore((s) => s.fetchAgentBoundConnectors);
    const [useFetchNorthCXSkillConnections, useFetchUserComposioConnections, useFetchAgentSkills] =
      useToolStore((s) => [
        s.useFetchNorthCXSkillConnections,
        s.useFetchUserComposioConnections,
        s.useFetchAgentSkills,
      ]);

    useFetchInstalledPlugins();
    // Keep each SWR handle so a failed skill fetch surfaces error + Retry instead
    // of a fake-empty list (each hook syncs into the store only on success —
    //
    const isConnectorView = viewMode !== 'skill';
    const northcxSkillsSWR = useFetchNorthCXSkillConnections(isNorthCXSkillEnabled);
    const composioSWR = useFetchUserComposioConnections(isComposioEnabled);
    const agentSkillsSWR = useFetchAgentSkills(viewMode === 'skill');
    const skillsError =
      viewMode === 'skill'
        ? agentSkillsSWR.error
        : (northcxSkillsSWR.error ?? composioSWR.error ?? connectorsSWR.error);
    const reloadSkills = () => {
      if (!isConnectorView) {
        void agentSkillsSWR.mutate();
        return;
      }
      void northcxSkillsSWR.mutate();
      void composioSWR.mutate();
      void connectorsSWR.mutate();
    };

    // Load custom connectors (new connector store) so user-added OAuth MCP
    // connectors appear in the Connectors tab list.
    useEffect(() => {
      if (!isConnectorsInit) fetchConnectors();
    }, [isConnectorsInit, fetchConnectors]);

    // Load agent-owned connectors (across all agents) for the Agent Connectors
    // section — connector view only.
    useEffect(() => {
      if (isConnectorView && !isAgentBoundInit) fetchAgentBoundConnectors();
    }, [isConnectorView, isAgentBoundInit, fetchAgentBoundConnectors]);

    const getNorthCXSkillServerByProvider = (providerId: string) => {
      return allNorthCXSkillServers.find((server) => server.identifier === providerId);
    };

    const getComposioServerByIdentifier = (identifier: string) => {
      return allComposioServers.find((server) => server.identifier === identifier);
    };

    const connectionState = {
      isComposioActive: (identifier: string) =>
        getComposioServerByIdentifier(identifier)?.status === ComposioServerStatus.ACTIVE,
      isNorthCXConnected: (providerId: string) =>
        getNorthCXSkillServerByProvider(providerId)?.status === NorthCXSkillStatus.CONNECTED,
    };

    // The connector catalog contains OAuth integrations, connected first.
    // A few dozen entries: cheap enough to derive on each render.
    const allIntegrations = buildIntegrationItems({
      ...connectionState,
      connectorAvailability: { composio: isComposioEnabled, northcx: isNorthCXSkillEnabled },
    });

    // Each workspace tab lists its own pool. Built-in tools, plugins and agent
    // connectors carry no visibility and stay with the shared pool; a connector
    // row lists under the tab of its visibility, and an OAuth integration
    // (Composio, NorthCX) under the tabs of its connector rows.
    const isPrivateTab = isConnectorView && visibility === 'private';
    const inTab = (c: ConnectorWithTools) => isInConnectorTab(c, visibility);
    const customConnectors = allCustomConnectors.filter(inTab);
    const marketplaceConnectors = allMarketplaceConnectors.filter(inTab);
    const tabVisibility = isConnectorView ? visibility : undefined;
    const integrations = allIntegrations.filter((item) => {
      if (item.type === 'composio')
        return isIntegrationInConnectorTab(
          item.serverType.identifier,
          connectorTabRows,
          tabVisibility,
          getComposioServerByIdentifier(item.serverType.identifier)?.connectedAccountId,
        );
      return isIntegrationInConnectorTab(item.provider.id, connectorTabRows, tabVisibility);
    });
    const communityMCPs = isPrivateTab
      ? []
      : installedPluginList.filter((plugin) => plugin.type === 'plugin');
    const customMCPs = isPrivateTab
      ? []
      : installedPluginList.filter((plugin) => plugin.type === 'customPlugin');
    const agentBoundConnectors = isPrivateTab ? [] : allAgentBoundConnectors;

    const connectorTabCount = countConnectorTabItems({
      customConnectors,
      integrations,
      marketplaceConnectors,
    });
    const hasAnySkills =
      viewMode === 'skill'
        ? marketAgentSkills.length > 0 || userAgentSkills.length > 0
        : connectorTabCount > 0 ||
          communityMCPs.length > 0 ||
          customMCPs.length > 0 ||
          agentBoundConnectors.length > 0;

    // The page header's refresh re-fetches every list this view shows, keeping
    // the painted rows until the new data lands.
    const refreshAll = () => {
      if (refreshing) return;
      setRefreshing(true);
      const requests = isConnectorView
        ? [
            northcxSkillsSWR.mutate(),
            composioSWR.mutate(),
            connectorsSWR.mutate(),
            fetchAgentBoundConnectors(),
          ]
        : [agentSkillsSWR.mutate()];
      void Promise.allSettled(requests).finally(() => setRefreshing(false));
    };
    const header = renderHeader({ onRefresh: refreshAll, refreshing });

    const privateState = isPrivateTab
      ? privateTabState({
          count: connectorTabCount,
          error: connectorsSWR.error,
          isConnectorsInit,
        })
      : undefined;
    if (
      privateState === 'loading' ||
      (viewMode === 'skill' && !hasAnySkills && agentSkillsSWR.isLoading && !skillsError)
    )
      return (
        <>
          {header}
          <SkeletonList aria-busy paddingBlock={12} rows={4} />
        </>
      );
    if (privateState === 'error') {
      return (
        <>
          {header}
          <Center className={stylex.props(styles.container).className} paddingBlock={48}>
            <AsyncError
              error={connectorsSWR.error}
              variant={'block'}
              onRetry={() => void connectorsSWR.mutate()}
            />
          </Center>
        </>
      );
    }
    if (privateState === 'empty') {
      return (
        <>
          {header}
          <Center className={stylex.props(styles.container).className} paddingBlock={48}>
            <Empty
              description={t('skillView.privateConnectorsEmpty.desc')}
              icon={LockIcon}
              title={t('skillView.privateConnectorsEmpty.title')}
            />
          </Center>
        </>
      );
    }

    // A failed fetch must read as a failure with Retry, never as the "no skills"
    // empty (error gated ahead of empty).
    if (skillsError && !hasAnySkills) {
      return (
        <>
          {header}
          <Center className={stylex.props(styles.container).className} paddingBlock={48}>
            <AsyncError error={skillsError} variant={'block'} onRetry={reloadSkills} />
          </Center>
        </>
      );
    }

    if (!hasAnySkills) {
      return (
        <>
          {header}
          <Center className={stylex.props(styles.container).className} paddingBlock={48}>
            <Empty
              icon={SkillsIcon}
              title={t(viewMode === 'skill' ? 'skillView.empty.title' : 'tab.skillEmpty')}
              description={t(
                viewMode === 'skill' ? 'skillView.empty.description' : 'tab.skillDesc',
              )}
            />
          </Center>
        </>
      );
    }

    const renderAgentSkills = (skills: typeof marketAgentSkills) =>
      skills.map((skill) => (
        <AgentSkillItem
          key={skill.id}
          skill={skill}
          onSelect={() => onSelect(skill.id, 'agent-skill')}
        />
      ));

    // ── Connector entries, filtered by the page search ───────────────────────
    const match = (...fields: Array<string | null | undefined>) =>
      matchesConnectorKeyword(keyword, fields);

    const communitySkillItems = integrations.filter((item) =>
      matchesIntegrationKeyword(item, keyword, t),
    );
    const visibleCommunityMCPs = communityMCPs.filter((p) =>
      match(p.title, p.identifier, p.author),
    );
    const visibleMarketplaceConnectors = marketplaceConnectors.filter((c) =>
      match(c.name, c.identifier),
    );
    const visibleCustomMCPs = customMCPs.filter((p) => match(p.title, p.identifier));
    const visibleCustomConnectors = customConnectors.filter((c) => match(c.name, c.identifier));
    const visibleAgentConnectors = agentBoundConnectors.filter((c) =>
      match(c.name, c.identifier, c.agentTitle),
    );

    const renderIntegration = (item: IntegrationItem) => {
      switch (item.type) {
        case 'northcx': {
          return (
            <NorthCXSkillItem
              connectable={isNorthCXSkillEnabled}
              key={item.provider.id}
              provider={item.provider}
              server={getNorthCXSkillServerByProvider(item.provider.id)}
              onSelect={() => onSelect(item.provider.id, 'northcx-connector')}
            />
          );
        }
        case 'composio': {
          return (
            <ComposioSkillItem
              key={item.serverType.identifier}
              server={getComposioServerByIdentifier(item.serverType.identifier)}
              serverType={item.serverType}
              onSelect={() => onSelect(item.serverType.identifier, 'plugin')}
            />
          );
        }
        default: {
          return null;
        }
      }
    };

    const renderCommunityMCPs = () => [
      ...visibleCommunityMCPs.map((plugin) => (
        <McpSkillItem
          isLegacyPlugin
          author={plugin.author}
          avatar={plugin.avatar}
          identifier={plugin.identifier}
          key={plugin.identifier}
          runtimeType={plugin.runtimeType}
          title={plugin.title || plugin.identifier}
          type={plugin.type as NorthCXToolType}
          onSelect={() => onSelect(plugin.identifier, 'plugin')}
        />
      )),
      // Servers added from the former Marketplace as connectors (no legacy plugin row)
      ...visibleMarketplaceConnectors.map((c) => (
        <McpSkillItem
          avatar={c.metadata?.avatar as string | undefined}
          identifier={c.identifier}
          key={c.id}
          runtimeType="mcp"
          title={c.name || c.identifier}
          type={'plugin' as NorthCXToolType}
          onSelect={() => onSelect(c.identifier, 'mcp-connector')}
        />
      )),
    ];

    // Custom connectors from the connector store (user-added OAuth MCP servers),
    // then legacy custom MCP plugins.
    const renderCustomConnectors = () => [
      ...visibleCustomConnectors.map((c) => {
        const brokenAccounts = countAccountsNeedingReauth(c.links);
        return (
          <McpSkillItem
            avatar={typeof c.metadata?.avatar === 'string' ? c.metadata.avatar : undefined}
            identifier={c.identifier}
            key={c.id}
            runtimeType="mcp"
            title={c.name || c.identifier}
            type={'customPlugin' as NorthCXToolType}
            description={
              brokenAccounts > 0 ? <AccountsNeedReauth count={brokenAccounts} /> : undefined
            }
            onSelect={() => onSelect(c.identifier, 'mcp-connector')}
          />
        );
      }),
      ...visibleCustomMCPs.map((plugin) => (
        <McpSkillItem
          isLegacyPlugin
          author={plugin.author}
          avatar={plugin.avatar}
          identifier={plugin.identifier}
          key={plugin.identifier}
          runtimeType={plugin.runtimeType}
          title={plugin.title || plugin.identifier}
          type={plugin.type as NorthCXToolType}
          onSelect={() => onSelect(plugin.identifier, 'mcp-connector')}
        />
      )),
    ];

    const renderAgentConnectors = () =>
      visibleAgentConnectors.map((c) => (
        <AgentConnectorItem
          connector={c}
          key={c.id}
          onSelect={() => onSelect(c.id, 'agent-connector')}
        />
      ));

    const toggleExpanded = (key: string) =>
      setExpanded((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      });

    // Installed groups what is already added (enabled built-ins, connected
    // OAuth apps), so the type groups below read as what is left to add.
    const isConnected = (item: IntegrationItem) => isIntegrationConnected(item, connectionState);
    const oauth = partitionByInstalled(communitySkillItems, isConnected);

    const sections = (
      isConnectorView
        ? [
            {
              items: oauth.installed.map(renderIntegration),
              key: 'installed',
              label: t('connectorMarket.section.installed'),
            },
            {
              items: oauth.available.map(renderIntegration),
              key: 'communityConnectors',
              label: t('skillGroup.communityConnectors'),
            },
            {
              items: renderCommunityMCPs(),
              key: 'communityTools',
              label: t('skillGroup.communityTools'),
            },
            {
              items: renderCustomConnectors(),
              key: 'customConnectors',
              label: t('skillGroup.customConnectors'),
            },
            {
              items: renderAgentConnectors(),
              key: 'agentConnectors',
              label: t('skillGroup.agentConnectors'),
            },
          ]
        : [
            {
              items: renderAgentSkills(
                marketAgentSkills.filter((skill) =>
                  match(skill.name, skill.identifier, skill.description),
                ),
              ),
              key: 'communitySkills',
              label: t('skillGroup.communitySkills'),
            },
            {
              items: renderAgentSkills(
                userAgentSkills.filter((skill) =>
                  match(skill.name, skill.identifier, skill.description),
                ),
              ),
              key: 'customSkills',
              label: t('skillGroup.customSkills'),
            },
          ]
    ).filter((section) => section.items.length > 0);

    return (
      <>
        {header}
        {sections.length === 0 ? (
          // Searching found nothing: say what was searched and offer the way back.
          <Center paddingBlock={64}>
            <Empty
              description={t('connectorMarket.empty.searchDesc')}
              icon={SearchX}
              action={
                onClearKeyword && (
                  <Button onClick={onClearKeyword}>{t('connectorMarket.empty.clear')}</Button>
                )
              }
              title={t(
                isConnectorView ? 'connectorMarket.empty.search' : 'skillView.empty.search',
                { keyword: keyword?.trim() },
              )}
            />
          </Center>
        ) : (
          <div {...stylex.props(styles.pageSections)}>
            {sections.map(({ items, key, label }) => {
              const isExpanded = expanded.has(key);
              // A search shows every hit; otherwise long groups preview their first rows.
              const searching = !!keyword?.trim();
              const { hiddenCount, visible } = getVisibleSectionItems(
                items,
                isExpanded || searching,
              );
              const expandable = isSectionExpandable({
                expanded: isExpanded,
                hiddenCount,
                searching,
              });
              const toggleLabel = isExpanded
                ? t('connectorMarket.section.showLess')
                : `${t('connectorMarket.section.showAll')} (${items.length})`;
              return (
                <section key={key} {...stylex.props(styles.pageSection)}>
                  <PageSectionHeading
                    expandable={expandable}
                    expanded={isExpanded}
                    label={label}
                    toggleLabel={toggleLabel}
                    onToggle={() => toggleExpanded(key)}
                  />
                  <div {...stylex.props(styles.pageGrid)}>{visible}</div>
                </section>
              );
            })}
          </div>
        )}
      </>
    );
  },
);

SkillList.displayName = 'SkillList';

export default SkillList;
