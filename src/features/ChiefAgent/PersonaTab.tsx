'use client';

import { type EmojiPickerProps, Icon, Tooltip } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { Images } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { replaceLegacyPersona } from '@/components/Avatar/legacyPersona';
import { ICON_SIZE } from '@/const/iconSize';

import { CHIEF_AGENT_ARTWORKS } from './artwork';

type EmojiPickerCustomTab = NonNullable<EmojiPickerProps['customTabs']>[number];

const TILE = 52;

const styles = stylex.create({
  grid: {
    display: 'grid',
    gap: '8px',
    gridTemplateColumns: 'repeat(4, 1fr)',
    width: '320px',
    padding: '6px',
  },
  option: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '6px',
    paddingBlock: '8px',
    paddingInline: 0,
    borderRadius: '10px',
    borderWidth: 0,
    fontSize: '12px',
    color: cssVar.colorText,
    backgroundColor: { 'default': 'transparent', ':hover': cssVar.colorFillTertiary },
    cursor: 'pointer',
  },
  selected: { boxShadow: `0 0 0 2px ${cssVar.colorText}` },
  tile: { display: 'block' },
});

const findArtwork = (avatar?: string | null) => {
  const src = replaceLegacyPersona(avatar);
  return src ? CHIEF_AGENT_ARTWORKS.find((item) => item.avatar === src) : undefined;
};

interface PersonaGridProps {
  onChange: (avatar: string) => void;
  value?: string | null;
}

const PersonaGrid = ({ onChange, value }: PersonaGridProps) => {
  const { t } = useTranslation('components');
  const picked = findArtwork(value);

  return (
    <div role={'radiogroup'} {...stylex.props(styles.grid)}>
      {CHIEF_AGENT_ARTWORKS.map(({ avatar, id }) => {
        const selected = id === picked?.id;
        return (
          <button
            aria-checked={selected}
            key={id}
            role={'radio'}
            type={'button'}
            onClick={() => onChange(avatar)}
            {...stylex.props(styles.option, selected && styles.selected)}
          >
            <img
              alt={''}
              draggable={false}
              height={TILE}
              src={avatar}
              width={TILE}
              {...stylex.props(styles.tile)}
            />
            {t(`agentTile.gallery.${id}`)}
          </button>
        );
      })}
    </div>
  );
};

/**
 * The `EmojiPicker` tab for the ready-made tiles, one per customer-service job. A pick is the
 * picture's path, stored like an uploaded avatar; an avatar that is one of them opens on this tab.
 */
export const createAgentPersonaTab = (title: string): EmojiPickerCustomTab => ({
  label: (
    <Tooltip title={title}>
      <Icon icon={Images} size={{ size: ICON_SIZE.xl, strokeWidth: 2.5 }} />
    </Tooltip>
  ),
  placement: 'start',
  render: (handleAvatarChange, avatar) => (
    <PersonaGrid value={avatar} onChange={(next) => handleAvatarChange(next)} />
  ),
  renderValue: (avatar, size) => {
    const artwork = findArtwork(avatar);
    return artwork ? <img alt={''} height={size} src={artwork.avatar} width={size} /> : undefined;
  },
  value: 'agent-persona',
});
