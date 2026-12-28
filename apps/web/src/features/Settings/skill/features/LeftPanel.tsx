'use client';

import { Icon, Tabs } from '@lobehub/ui';
import type { ConnectorVisibility } from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import { LockIcon, UsersIcon } from 'lucide-react';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { densityTokens } from '@/styles/density.stylex';

import { pillTabClassNames } from '../pillTabs';
import CatalogPageHeader from './CatalogPageHeader';
import ConnectorManagePolicy from './ConnectorManagePolicy';
import { type ToolDetailType } from './SkillDetail';
import SkillList, { type SkillListHeaderContext, type SkillViewMode } from './SkillList';

const styles = stylex.create({
  pageBody: { paddingBlockStart: '0', paddingBlockEnd: '24px', paddingInline: '0' },
  // 8px under the header + 12px: the Codex 20px from description to view tabs.
  pageTabs: {
    paddingBlockStart: densityTokens['--northcx-density-content-gap'],
    paddingInline: densityTokens['--northcx-density-content-gap'],
  },
});

interface LeftPanelProps {
  /**
   * Lay the header out for a phone. The search field moves under
   * the title row, which keeps just refresh and Add, so nothing overflows.
   */
  compact?: boolean;
  onSelect: (identifier: string, type: ToolDetailType) => void;
  onVisibilityChange?: (visibility: ConnectorVisibility) => void;
  viewMode: SkillViewMode;
  /**
   * Workspace connectors only: the active tab — the shared pool (`public`) or
   * the caller's private connectors. Unset outside a workspace (no tabs).
   */
  visibility?: ConnectorVisibility;
}

const LeftPanel = memo<LeftPanelProps>(
  ({ compact, onSelect, onVisibilityChange, viewMode, visibility }) => {
    const { t } = useTranslation('setting');
    const [keyword, setKeyword] = useState('');

    const isConnectorView = viewMode !== 'skill';
    const isPrivateTab = isConnectorView && visibility === 'private';
    const visibilityTabs = isConnectorView && visibility && (
      <Tabs
        activeKey={visibility}
        classNames={pillTabClassNames}
        size={'middle'}
        variant={'rounded'}
        items={[
          {
            icon: <Icon icon={UsersIcon} />,
            key: 'public',
            label: t('skillView.connectorTabs.workspace'),
          },
          {
            icon: <Icon icon={LockIcon} />,
            key: 'private',
            label: t('skillView.connectorTabs.private'),
          },
        ]}
        onChange={(key) => onVisibilityChange?.(key as ConnectorVisibility)}
      />
    );
    const renderHeader = ({ onRefresh, refreshing }: SkillListHeaderContext) => (
      <>
        <CatalogPageHeader
          compact={compact}
          keyword={keyword}
          refreshing={refreshing}
          viewMode={viewMode}
          visibility={visibility}
          toolbarExtra={
            isConnectorView && !isPrivateTab && <ConnectorManagePolicy variant={'toolbar'} />
          }
          onKeywordChange={setKeyword}
          onRefresh={onRefresh}
        />
        {visibilityTabs && <div {...stylex.props(styles.pageTabs)}>{visibilityTabs}</div>}
        {/* A member who may not manage shared connectors reads why once, here */}
        {isConnectorView && !isPrivateTab && <ConnectorManagePolicy variant={'page'} />}
      </>
    );

    return (
      <div {...stylex.props(styles.pageBody)}>
        <SkillList
          keyword={keyword}
          renderHeader={renderHeader}
          viewMode={viewMode}
          visibility={visibility}
          onClearKeyword={() => setKeyword('')}
          onSelect={onSelect}
        />
      </div>
    );
  },
);

LeftPanel.displayName = 'SkillSettingsLeftPanel';

export default LeftPanel;
