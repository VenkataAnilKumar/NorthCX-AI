import { type GroupAvatarProps, parseAgentAvatar } from '@lobehub/ui';

import { replaceLegacyPersona } from '@/components/Avatar/legacyPersona';

import AgentTile from './AgentTile';
import { isGeneratedAgentAvatar } from './resolve';

type StackAvatar = Exclude<NonNullable<GroupAvatarProps['avatars']>[number], string>;

const FILL_TILE = { height: '100%', width: '100%' };

/**
 * A member of a `GroupAvatar` stack. Without an avatar of its own it draws the
 * generated tile (the one its owner picked, if any), which fills the size the
 * stack gives it.
 */
export const toStackAvatar = <T extends StackAvatar & { seed?: string | null }>(
  { seed, ...member }: T,
  index: number,
): StackAvatar => {
  const { avatar } = member;
  if (typeof avatar !== 'string' ? !!avatar : !isGeneratedAgentAvatar(avatar))
    return { ...member, avatar: replaceLegacyPersona(avatar) };

  const choice = typeof avatar === 'string' ? parseAgentAvatar(avatar) : undefined;

  return {
    ...member,
    avatar: <AgentTile {...choice} seed={seed || `member-${index}`} style={FILL_TILE} />,
    background: undefined,
  };
};
