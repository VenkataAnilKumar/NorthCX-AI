'use client';

import {
  AGENT_AVATAR_COLORS,
  AGENT_AVATAR_SHAPES,
  type AgentAvatarValue,
  Flexbox,
} from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import AgentTile from './AgentTile';
import { AGENT_TILE_COLORS } from './tile';

const styles = stylex.create({
  active: { boxShadow: `0 0 0 2px ${cssVar.colorBgElevated}, 0 0 0 4px ${cssVar.colorText}` },
  color: {
    width: '22px',
    height: '22px',
    padding: 0,
    borderColor: cssVar.colorBorder,
    borderRadius: '6px',
    borderStyle: 'solid',
    borderWidth: '1px',
    cursor: 'pointer',
  },
  colors: {
    display: 'grid',
    gridTemplateColumns: 'repeat(9, 22px)',
    justifyContent: 'space-between',
  },
  icon: {
    width: '36px',
    height: '36px',
    padding: 0,
    borderRadius: '8px',
    borderWidth: 0,
    backgroundColor: 'transparent',
    cursor: 'pointer',
  },
  icons: {
    display: 'grid',
    gridTemplateColumns: 'repeat(6, 36px)',
    justifyContent: 'space-between',
    rowGap: '10px',
  },
});

const DEFAULT_VALUE: AgentAvatarValue = { color: 'geekblue', shape: 'lobot' };

interface AgentTilePickerProps {
  defaultValue?: AgentAvatarValue;
  onChange: (value: AgentAvatarValue) => void;
}

/** Choose the icon and color of an agent's tile. */
const AgentTilePicker = memo<AgentTilePickerProps>(({ defaultValue = DEFAULT_VALUE, onChange }) => {
  const { t } = useTranslation('components');
  const [current, setCurrent] = useState(defaultValue);

  const pick = (next: AgentAvatarValue) => {
    setCurrent(next);
    onChange(next);
  };

  return (
    <Flexbox gap={16} padding={6} width={300}>
      <div aria-label={t('agentTile.icons')} role={'group'} {...stylex.props(styles.icons)}>
        {AGENT_AVATAR_SHAPES.map((shape) => {
          const active = shape === current.shape;
          const label = t(`agentTile.icon.${shape}`);
          return (
            <button
              aria-label={label}
              aria-pressed={active}
              key={shape}
              title={label}
              type={'button'}
              onClick={() => pick({ ...current, shape })}
              {...stylex.props(styles.icon, active && styles.active)}
            >
              <AgentTile color={current.color} shape={shape} size={36} />
            </button>
          );
        })}
      </div>
      <div aria-label={t('agentTile.colors')} role={'group'} {...stylex.props(styles.colors)}>
        {AGENT_AVATAR_COLORS.map((color) => {
          const active = color === current.color;
          const label = t(`agentTile.color.${color}`);
          const props = stylex.props(styles.color, active && styles.active);
          return (
            <button
              aria-label={label}
              aria-pressed={active}
              key={color}
              title={label}
              type={'button'}
              {...props}
              style={{ ...props.style, background: AGENT_TILE_COLORS[color].background }}
              onClick={() => pick({ ...current, color })}
            />
          );
        })}
      </div>
    </Flexbox>
  );
});

AgentTilePicker.displayName = 'AgentTilePicker';

export default AgentTilePicker;
