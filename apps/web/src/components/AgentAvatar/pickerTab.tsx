'use client';

import {
  type EmojiPickerProps,
  Icon,
  parseAgentAvatar,
  stringifyAgentAvatar,
  Tooltip,
} from '@lobehub/ui';
import { LayoutGrid } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { ICON_SIZE } from '@/const/iconSize';

import AgentTile from './AgentTile';
import AgentTilePicker from './AgentTilePicker';
import { getAgentTileTraits } from './tile';

type EmojiPickerCustomTab = NonNullable<EmojiPickerProps['customTabs']>[number];

/**
 * The icon and color the picker opens on: the tile the agent picked, else the one its id draws —
 * so opening the picker shows what the agent wears now, not an empty selection.
 */
export const agentAvatarPickerDefault = (avatar?: string | null, agentId?: string | null) =>
  parseAgentAvatar(avatar) ?? (agentId ? getAgentTileTraits(agentId) : undefined);

const TabLabel = () => {
  const { t } = useTranslation('components');

  return (
    <Tooltip title={t('agentTile.tab')}>
      <Icon icon={LayoutGrid} size={{ size: ICON_SIZE.xl, strokeWidth: 2.5 }} />
    </Tooltip>
  );
};

/**
 * The `EmojiPicker` tab for picking an agent's tile. A pick keeps the popup open so icons and
 * colors can be tried in a row; the value is an `agent-avatar:<shape>:<color>` string, drawn by
 * `AgentAvatar`.
 */
export const createAgentCharacterTab = (agentId?: string | null): EmojiPickerCustomTab => ({
  label: <TabLabel />,
  placement: 'start',
  render: (handleAvatarChange, avatar) => (
    <AgentTilePicker
      defaultValue={agentAvatarPickerDefault(avatar, agentId)}
      onChange={(choice) => handleAvatarChange(stringifyAgentAvatar(choice), { keepOpen: true })}
    />
  ),
  renderValue: (avatar, size) => {
    const choice = parseAgentAvatar(avatar);
    return choice ? <AgentTile {...choice} size={size} /> : undefined;
  },
  value: 'agent-avatar',
});
