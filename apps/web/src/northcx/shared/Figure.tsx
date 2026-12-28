'use client';

import { Flexbox } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

const styles = stylex.create({
  bad: { color: cssVar.colorErrorText },
  figure: { margin: 0, fontSize: '34px', fontWeight: 700, lineHeight: 1.1 },
  figures: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
    gap: '24px',
    margin: 0,
  },
  good: { color: cssVar.colorSuccessText },
  text: { margin: 0, fontSize: '14px', color: cssVar.colorTextSecondary },
  waiting: { color: 'var(--ncx-person)' },
});

export interface Change {
  /** Whether it went the way you would want, or nothing when neither way is better. */
  good?: boolean;
  text: string;
}

export const Figures = ({ children }: { children: ReactNode }) => (
  <dl {...stylex.props(styles.figures)}>{children}</dl>
);

interface FigureProps {
  change?: Change;
  /** The counts behind a percentage. */
  detail?: string;
  /** Where people wait for you; draws the figure as something to act on. */
  link?: string;
  name: string;
  value: number | string;
}

/** One number worth reading on its own. */
export const Figure = ({ change, detail, link, name, value }: FigureProps) => (
  <Flexbox gap={4}>
    <dt {...stylex.props(styles.text)}>{name}</dt>
    <dd {...stylex.props(styles.figure, !!link && styles.waiting)}>
      {link ? (
        <Link style={{ color: 'inherit' }} to={link}>
          {value}
        </Link>
      ) : (
        value
      )}
    </dd>
    {detail && <dd {...stylex.props(styles.text)}>{detail}</dd>}
    {change && (
      <dd
        {...stylex.props(
          styles.text,
          change.good === true && styles.good,
          change.good === false && styles.bad,
        )}
      >
        {change.text}
      </dd>
    )}
  </Flexbox>
);
