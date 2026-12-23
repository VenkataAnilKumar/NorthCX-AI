'use client';

import { ICON_SIZE } from '@lobechat/const/iconSize';
import { Icon } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import type { LucideIcon } from 'lucide-react';
import { memo, type ReactNode } from 'react';

/** Who is acting. Teal always means the AI agent, amber always means a person. */
export type Actor = 'agent' | 'neutral' | 'person';

const styles = stylex.create({
  agent: { color: 'var(--ncx-agent)', backgroundColor: 'var(--ncx-agent-bg)' },
  neutral: { color: cssVar.colorTextSecondary, backgroundColor: cssVar.colorFillTertiary },
  person: { color: 'var(--ncx-person)', backgroundColor: 'var(--ncx-person-bg)' },
  tag: {
    borderRadius: '6px',
    paddingBlock: '2px',
    paddingInline: '8px',
    fontSize: '13px',
    fontWeight: 600,
    lineHeight: '20px',
    whiteSpace: 'nowrap',
  },
  tile: {
    display: 'grid',
    flexShrink: 0,
    placeItems: 'center',
    borderRadius: '10px',
    width: '36px',
    height: '36px',
  },
});

export const ActorTag = memo<{ actor: Actor; children: ReactNode }>(({ actor, children }) => (
  <span {...stylex.props(styles.tag, styles[actor])}>{children}</span>
));

export const ActorTile = memo<{ actor: Actor; icon: LucideIcon }>(({ actor, icon }) => (
  <span aria-hidden {...stylex.props(styles.tile, styles[actor])}>
    <Icon icon={icon} size={ICON_SIZE.lg} />
  </span>
));
