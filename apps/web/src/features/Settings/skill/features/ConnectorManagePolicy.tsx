'use client';

import { Block, Select, Text, toast, Tooltip } from '@lobehub/ui';
import { type WorkspaceConnectorMemberManage } from '@northcx/types';
import * as stylex from '@stylexjs/stylex';
import { UsersIcon } from 'lucide-react';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useConnectorManagePolicy } from '@/hooks/useConnectorManagePolicy';
import { updateConnectorManagePolicy } from '@/services/connectorManagePolicy';

import {
  type ConnectorManagePolicyVariant,
  resolveConnectorManagePolicyView,
} from './connectorManagePolicyView';

const styles = stylex.create({
  // One line under the page header, aligned with the rows' 12px inset.
  notice: { paddingBlockStart: '12px', paddingInline: '12px' },
  // The Codex scope dropdown ("Local"): a filled pill in the header toolbar.
  // No radius token reaches a pill.
  pill: { flex: 'none', width: '200px', borderRadius: '999px' },
});

/**
 * Workspace owners and admins choose whether members may maintain the shared
 * connectors. A restricted member gets one line saying so here instead of a
 * repeated label on every row, which only offers "Ask an admin".
 */
interface ConnectorManagePolicyProps {
  /** See {@link ConnectorManagePolicyVariant}. */
  variant: ConnectorManagePolicyVariant;
}

const ConnectorManagePolicy = memo<ConnectorManagePolicyProps>(({ variant }) => {
  const { t } = useTranslation('setting');
  const { data: policy } = useConnectorManagePolicy();
  const [updating, setUpdating] = useState(false);

  const view = resolveConnectorManagePolicyView(policy, variant);
  if (!policy || view === 'none') return null;

  if (view === 'notice')
    return (
      <div {...stylex.props(styles.notice)}>
        <Block paddingBlock={10} paddingInline={16} variant={'filled'}>
          <Text type={'secondary'}>{t('tools.connectorFeedback.restricted')}</Text>
        </Block>
      </div>
    );

  const handleChange = async (value: WorkspaceConnectorMemberManage) => {
    setUpdating(true);
    try {
      await updateConnectorManagePolicy(value);
    } catch {
      toast.error(t('tools.connectorPolicy.updateFailed'));
    } finally {
      setUpdating(false);
    }
  };

  const options = [
    { label: t('tools.connectorPolicy.options.allMembers'), value: 'all_members' },
    { label: t('tools.connectorPolicy.options.onlyAdmins'), value: 'admins_only' },
  ];

  return (
    // The pill only names the choice; its title and what it governs ride on the tooltip.
    // `Select` forwards neither `aria-label` nor its trigger `id`, so a
    // labelled group names the control for assistive tech.
    <div aria-label={t('tools.connectorPolicy.title')} role={'group'}>
      <Tooltip
        placement={'bottom'}
        title={`${t('tools.connectorPolicy.title')} · ${t('tools.connectorPolicy.desc')}`}
      >
        <Select
          className={stylex.props(styles.pill).className}
          disabled={updating}
          options={options}
          prefix={UsersIcon}
          value={policy.memberManage}
          variant={'filled'}
          onChange={(value: unknown) => void handleChange(value as WorkspaceConnectorMemberManage)}
        />
      </Tooltip>
    </div>
  );
});

ConnectorManagePolicy.displayName = 'ConnectorManagePolicy';

export default ConnectorManagePolicy;
