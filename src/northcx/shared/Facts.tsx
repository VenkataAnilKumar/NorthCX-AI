'use client';

import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import type { ReactNode } from 'react';

const styles = stylex.create({
  fact: { display: 'flex', flexDirection: 'column', gap: '2px', margin: 0 },
  facts: { display: 'flex', flexDirection: 'column', gap: '12px', margin: 0 },
  label: { fontSize: '13px', color: cssVar.colorTextSecondary },
  value: { margin: 0, fontSize: '15px', fontWeight: 500, overflowWrap: 'anywhere' },
});

export const Facts = ({ children }: { children: ReactNode }) => (
  <dl {...stylex.props(styles.facts)}>{children}</dl>
);

export const Fact = ({ name, value }: { name: string; value: ReactNode }) => (
  <div {...stylex.props(styles.fact)}>
    <dt {...stylex.props(styles.label)}>{name}</dt>
    <dd {...stylex.props(styles.value)}>{value}</dd>
  </div>
);
