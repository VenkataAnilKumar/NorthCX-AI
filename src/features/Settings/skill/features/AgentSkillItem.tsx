'use client';

import { confirmModal, Icon } from '@lobehub/ui';
import { SkillsIcon } from '@lobehub/ui/icons';
import { type SkillListItem } from '@northcx/types';
import { DownloadIcon, Trash2 } from 'lucide-react';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ICON_SIZE } from '@/const/iconSize';
import { GitHubSkillUpdate, hasGitHubSource } from '@/features/AgentSkillDetail/GitHubSkillUpdate';
import { usePermission } from '@/hooks/usePermission';
import { useResourceManageable } from '@/hooks/useResourceManageable';
import { agentSkillService } from '@/services/skill';
import { useToolStore } from '@/store/tool';
import { downloadFile } from '@/utils/client/downloadFile';

import { RowMoreMenu } from './RowActions';
import SkillListRow from './SkillListRow';

interface AgentSkillItemProps {
  onSelect: () => void;
  skill: SkillListItem;
}

const AgentSkillItem = memo<AgentSkillItemProps>(({ skill, onSelect }) => {
  const { t: tc } = useTranslation('common');
  const { t: tp } = useTranslation('plugin');
  const [loading, setLoading] = useState(false);
  const { allowed: canEdit } = usePermission('edit_own_content');

  const canManage = useResourceManageable(skill.userId);

  const deleteAgentSkill = useToolStore((s) => s.deleteAgentSkill);
  const title = skill.name;

  const handleDownload = async () => {
    if (!skill.zipFileHash) return;
    setLoading(true);
    try {
      const result = await agentSkillService.getZipUrl(skill.id);
      if (result.url) {
        await downloadFile(result.url, `${result.name || skill.name}.zip`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleUninstall = () => {
    if (!canEdit || !canManage) return;
    confirmModal({
      okButtonProps: { danger: true },
      onOk: async () => {
        setLoading(true);
        try {
          await deleteAgentSkill(skill.id);
        } finally {
          setLoading(false);
        }
      },
      content: tp('store.actions.confirmUninstall'),
      okText: tp('store.actions.uninstall'),
      title: tp('store.actions.uninstall'),
    });
  };

  const updateAction = hasGitHubSource(skill) ? <GitHubSkillUpdate compact skill={skill} /> : null;

  return (
    <SkillListRow
      icon={() => <Icon icon={SkillsIcon} size={ICON_SIZE.xl} />}
      summary={skill.description}
      title={title}
      extra={
        <>
          {updateAction}
          <RowMoreMenu
            items={[
              ...(skill.zipFileHash
                ? [
                    {
                      disabled: loading,
                      icon: <Icon icon={DownloadIcon} />,
                      key: 'download',
                      label: tc('download'),
                      onClick: handleDownload,
                    },
                  ]
                : []),
              {
                danger: true,
                disabled: !canEdit || !canManage || loading,
                icon: <Icon icon={Trash2} />,
                key: 'uninstall',
                label: tp('store.actions.uninstall'),
                onClick: handleUninstall,
              },
            ]}
            onOpenDetail={onSelect}
          />
        </>
      }
      onClick={onSelect}
    />
  );
});

AgentSkillItem.displayName = 'AgentSkillItem';

export default AgentSkillItem;
