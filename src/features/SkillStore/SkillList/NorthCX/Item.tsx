'use client';

import { Avatar, confirmModal, cssVar, Icon } from '@lobehub/ui';
import { KeyRound, Unplug } from 'lucide-react';
import type React from 'react';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { ICON_SIZE } from '@/const/iconSize';
import { canReplaceBorrowedAuthorization } from '@/features/Settings/skill/features/connectorRowState';
import { RowAddAction, RowMoreMenu } from '@/features/Settings/skill/features/RowActions';
import SkillListRow from '@/features/Settings/skill/features/SkillListRow';
import { useNorthCXSkillScope } from '@/features/Settings/skill/features/useNorthCXSkillScope';
import { usePermission } from '@/hooks/usePermission';
import { useToolStore } from '@/store/tool';
import { northcxSkillStoreSelectors } from '@/store/tool/slices/northcxSkillStore/selectors';

import { useSkillConnect } from './useSkillConnect';

interface ItemProps {
  description?: string;
  icon: string | React.ComponentType;
  identifier: string;
  isConnected: boolean;
  label: string;
  onOpenDetail?: () => void;
  serverName?: string;
  type: 'composio' | 'northcx';
}

/** A NorthCX / Composio provider in the store, drawn as the Connectors page row. */
const Item = memo<ItemProps>(
  ({ description, icon, identifier, label, onOpenDetail, serverName, type }) => {
    const { t } = useTranslation('setting');
    const { allowed: canCreate } = usePermission('create_content');
    const { allowed: canEditContent } = usePermission('edit_own_content');
    // Only workspace admins change a workspace's NorthCX Skill connection.
    const northcxServer = useToolStore(
      northcxSkillStoreSelectors.getServerByIdentifier(identifier),
    );
    const scope = useNorthCXSkillScope(type === 'northcx' ? northcxServer : undefined, label);
    const canEdit = canEditContent && (type !== 'northcx' || scope.canManage);

    const { handleConnect, handleDisconnect, isConnected, isConnecting } = useSkillConnect({
      identifier,
      serverName,
      type,
    });

    // Get localized description
    const i18nPrefix =
      type === 'composio' ? 'tools.composio.servers' : 'tools.northcxSkill.providers';
    // @ts-ignore
    const localizedDescription = t(`${i18nPrefix}.${identifier}.description`, {
      defaultValue: description,
    });

    const confirmDisconnect = () => {
      if (!canEdit) return;
      confirmModal({
        cancelText: t('cancel', { ns: 'common' }),
        content: [
          scope.disconnectNote,
          t('tools.northcxSkill.disconnectConfirm.desc', { name: label }),
        ]
          .filter(Boolean)
          .join(' '),
        okButtonProps: { danger: true },
        okText: t('tools.northcxSkill.disconnect'),
        onOk: handleDisconnect,
        title: t('tools.northcxSkill.disconnectConfirm.title', { name: label }),
      });
    };

    // The workspace uses a member's personal authorization: an admin replaces it
    // with the workspace's own by authorizing it.
    const replaceItems =
      type === 'northcx' && canReplaceBorrowedAuthorization(northcxServer, canEdit)
        ? [
            {
              disabled: !canCreate || isConnecting,
              icon: <Icon icon={KeyRound} />,
              key: 'replace',
              label: t('tools.northcxSkill.reference.replace'),
              onClick: handleConnect,
            },
          ]
        : [];

    return (
      <SkillListRow
        description={isConnected ? scope.referenceNote : undefined}
        summary={localizedDescription}
        title={label}
        extra={
          isConnected ? (
            <RowMoreMenu
              items={[
                ...replaceItems,
                {
                  danger: true,
                  disabled: !canEdit,
                  icon: <Icon icon={Unplug} />,
                  key: 'disconnect',
                  label: t('tools.northcxSkill.disconnect'),
                  onClick: confirmDisconnect,
                },
              ]}
              onOpenDetail={onOpenDetail}
            />
          ) : (
            <RowAddAction
              disabled={!canCreate || !canEdit}
              label={t('tools.northcxSkill.connect')}
              loading={isConnecting}
              onClick={handleConnect}
            />
          )
        }
        icon={() =>
          typeof icon === 'string' ? (
            <Avatar alt={label} avatar={icon} size={20} />
          ) : (
            <Icon fill={cssVar.colorText} icon={icon as any} size={ICON_SIZE.xl} />
          )
        }
        onClick={onOpenDetail}
      />
    );
  },
);

Item.displayName = 'NorthCXListItem';

export default Item;
