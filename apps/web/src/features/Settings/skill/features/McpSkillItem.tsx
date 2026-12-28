'use client';

import { Avatar, Icon } from '@lobehub/ui';
import { McpIcon } from '@lobehub/ui/icons';
import { memo, type ReactNode } from 'react';

import { ICON_SIZE } from '@/const/iconSize';
import { type NorthCXToolType } from '@/types/tool/tool';

import Actions from './Actions';
import { RowMoreMenu } from './RowActions';
import SkillListRow from './SkillListRow';

interface McpSkillItemProps {
  author?: string;
  avatar?: string;
  /** Feedback line under the title. */
  description?: ReactNode;
  identifier: string;
  /** A legacy user_installed_plugins row, not a connector projection of the same identifier. */
  isLegacyPlugin?: boolean;
  onSelect: () => void;
  runtimeType?: string;
  title: string;
  type: NorthCXToolType;
}

const McpSkillItem = memo<McpSkillItemProps>(
  ({
    identifier,
    title,
    avatar,
    description,
    type,
    runtimeType,
    author,
    isLegacyPlugin,
    onSelect,
  }) => {
    const isMCP = runtimeType === 'mcp';

    return (
      <SkillListRow
        description={description}
        summary={author}
        title={title}
        extra={
          isLegacyPlugin ? (
            <Actions identifier={identifier} isMCP={isMCP} type={type} />
          ) : (
            <RowMoreMenu onOpenDetail={onSelect} />
          )
        }
        icon={() =>
          avatar && avatar !== 'MCP_AVATAR' ? (
            <Avatar avatar={avatar} shape="square" size={20} />
          ) : (
            <Icon icon={McpIcon} size={ICON_SIZE.xl} />
          )
        }
        onClick={onSelect}
      />
    );
  },
);

McpSkillItem.displayName = 'McpSkillItem';

export default McpSkillItem;
