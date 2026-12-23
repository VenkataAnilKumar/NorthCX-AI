import { confirmModal, Icon, toast } from '@lobehub/ui';
import { Unplug } from 'lucide-react';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { useFeishuCliConnection } from '@/features/Connectors/FeishuCliConnect';
import { RowMoreMenu } from '@/features/Settings/skill/features/RowActions';
import { useNorthCXSkillScope } from '@/features/Settings/skill/features/useNorthCXSkillScope';
import { useSkillConnect } from '@/features/SkillStore/SkillList/NorthCX/useSkillConnect';
import { usePermission } from '@/hooks/usePermission';
import { useToolStore } from '@/store/tool';
import { northcxSkillStoreSelectors } from '@/store/tool/slices/northcxSkillStore/selectors';

import type { MarketplaceApp } from './catalog';

/** Disconnect for an app connected as a NorthCX or Composio tool, behind a confirmation. */
const ToolMenu = memo<{
  app: MarketplaceApp & { tool: NonNullable<MarketplaceApp['tool']> };
  label: string;
  onOpenDetail: () => void;
}>(({ app, label, onOpenDetail }) => {
  const { t } = useTranslation('setting');
  const { allowed: canEditContent } = usePermission('edit_own_content');
  // Only workspace admins change a workspace's NorthCX Skill connection.
  const northcxServer = useToolStore(northcxSkillStoreSelectors.getServerByIdentifier(app.id));
  const scope = useNorthCXSkillScope(
    app.tool.type === 'northcx' ? northcxServer : undefined,
    app.name,
  );
  const canEdit = canEditContent && (app.tool.type !== 'northcx' || scope.canManage);
  const { handleDisconnect } = useSkillConnect({
    identifier: app.id,
    serverName: app.name,
    type: app.tool.type,
  });

  return (
    <RowMoreMenu
      label={label}
      items={[
        {
          danger: true,
          disabled: !canEdit,
          icon: <Icon icon={Unplug} />,
          key: 'disconnect',
          label: t('tools.northcxSkill.disconnect'),
          onClick: () =>
            confirmModal({
              cancelText: t('cancel', { ns: 'common' }),
              content: [
                scope.disconnectNote,
                t('tools.northcxSkill.disconnectConfirm.desc', { name: app.name }),
              ]
                .filter(Boolean)
                .join(' '),
              okButtonProps: { danger: true },
              okText: t('tools.northcxSkill.disconnect'),
              onOk: () => handleDisconnect(),
              title: t('tools.northcxSkill.disconnectConfirm.title', { name: app.name }),
            }),
        },
      ]}
      onOpenDetail={onOpenDetail}
    />
  );
});

ToolMenu.displayName = 'MarketplaceAppToolMenu';

/** Disconnect for an app connected through its CLI (Feishu), behind a confirmation. */
const CliConnectorMenu = memo<{ app: MarketplaceApp; label: string; onOpenDetail: () => void }>(
  ({ app, label, onOpenDetail }) => {
    const { t } = useTranslation(['setting', 'tool', 'common']);
    const { allowed: canEdit } = usePermission('edit_own_content');
    const { disconnect } = useFeishuCliConnection();

    return (
      <RowMoreMenu
        label={label}
        items={[
          {
            danger: true,
            disabled: !canEdit,
            icon: <Icon icon={Unplug} />,
            key: 'disconnect',
            label: t('tools.northcxSkill.disconnect'),
            onClick: () =>
              confirmModal({
                cancelText: t('cancel', { ns: 'common' }),
                content: t('connector.feishuCli.disconnectDesc', { ns: 'tool' }),
                okButtonProps: { danger: true },
                okText: t('tools.northcxSkill.disconnect'),
                onOk: async () => {
                  try {
                    await disconnect();
                  } catch (error) {
                    toast.error(
                      t('connector.feishuCli.disconnectFailed', {
                        ns: 'tool',
                        reason: (error as Error).message,
                      }),
                    );
                  }
                },
                title: t('tools.northcxSkill.disconnectConfirm.title', { name: app.name }),
              }),
          },
        ]}
        onOpenDetail={onOpenDetail}
      />
    );
  },
);

CliConnectorMenu.displayName = 'MarketplaceAppCliConnectorMenu';

/**
 * A connected row's `…`: Details, and Disconnect when the app is connected as a
 * tool. A chat channel or an integration (GitHub App, Linear workspace) is
 * managed on its page, so its menu only opens that.
 */
const AppRowMenu = memo<{ app: MarketplaceApp; label: string; onOpenDetail: () => void }>(
  ({ app, label, onOpenDetail }) => {
    const { tool } = app;
    if (app.cliConnector && app.toolConnected)
      return <CliConnectorMenu app={app} label={label} onOpenDetail={onOpenDetail} />;
    if (tool && app.toolConnected)
      return <ToolMenu app={{ ...app, tool }} label={label} onOpenDetail={onOpenDetail} />;
    return <RowMoreMenu label={label} onOpenDetail={onOpenDetail} />;
  },
);

AppRowMenu.displayName = 'MarketplaceAppRowMenu';

export default AppRowMenu;
