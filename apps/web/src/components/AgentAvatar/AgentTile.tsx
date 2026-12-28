'use client';

import type { AgentAvatarColor, AgentAvatarShape, AgentAvatarState } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { type CSSProperties, memo } from 'react';

import { AGENT_TILE_COLORS, AGENT_TILE_ICONS, getAgentTileTraits } from './tile';

const pulse = stylex.keyframes({
  '0%, 100%': { opacity: 1 },
  '50%': { opacity: 0.35 },
});

const styles = stylex.create({
  pulse: {
    animationDuration: '1.4s',
    animationIterationCount: 'infinite',
    animationName: { 'default': pulse, '@media (prefers-reduced-motion: reduce)': 'none' },
    animationTimingFunction: 'ease-in-out',
  },
  root: { display: 'block', flexShrink: 0 },
});

/** Mint: the agent is acting. Amber: it waits for a person. */
const STATE_COLORS: Partial<Record<AgentAvatarState, string>> = {
  blocked: 'var(--ncx-person-solid)',
  done: cssVar.colorSuccess,
  thinking: 'var(--ncx-agent-solid)',
  waiting: 'var(--ncx-person-solid)',
  working: 'var(--ncx-agent-solid)',
};

/** Drawn in the 40-unit box of the tile, so these are not pixels. */
const GLYPH = 22;
const GLYPH_OFFSET = (40 - GLYPH) / 2;

export interface AgentTileProps {
  /** Pulse the dot while the agent works. Dropped under `prefers-reduced-motion: reduce`. */
  animated?: boolean;
  color?: AgentAvatarColor;
  /** Accessible name; without one the tile is decorative. Also the seed when `seed` is absent. */
  name?: string;
  seed?: string;
  shape?: AgentAvatarShape;
  size?: number;
  /** Activity, shown as a dot in the top right corner. */
  state?: AgentAvatarState;
  style?: CSSProperties;
}

/** An agent without a picture of its own: a line icon on a flat tile, drawn from its id. */
const AgentTile = memo<AgentTileProps>(
  ({ animated, color, name, seed, shape, size = 40, state, style }) => {
    const traits = getAgentTileTraits(seed || name || '');
    const tile = AGENT_TILE_COLORS[color ?? traits.color];
    const Icon = AGENT_TILE_ICONS[shape ?? traits.shape];
    const dot = state && STATE_COLORS[state];
    const isActing = state === 'working' || state === 'thinking';
    const root = stylex.props(styles.root);

    return (
      <svg
        aria-hidden={name ? undefined : true}
        aria-label={name}
        className={root.className}
        height={size}
        role={name ? 'img' : undefined}
        style={{ ...root.style, ...style }}
        viewBox="0 0 40 40"
        width={size}
      >
        <rect fill={tile.background} height="40" rx="9" width="40" />
        <Icon
          aria-hidden
          color={tile.icon}
          size={GLYPH}
          strokeWidth={1.9}
          x={GLYPH_OFFSET}
          y={GLYPH_OFFSET}
        />
        {dot && (
          <circle
            cx="34"
            cy="6"
            data-state={state}
            fill={dot}
            r="4.5"
            stroke={cssVar.colorBgContainer}
            strokeWidth="2.5"
            {...stylex.props(animated && isActing && styles.pulse)}
          />
        )}
      </svg>
    );
  },
);

AgentTile.displayName = 'AgentTile';

export default AgentTile;
