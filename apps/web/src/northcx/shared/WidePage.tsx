'use client';

import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import type { ReactNode } from 'react';

const styles = stylex.create({
  columns: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))',
    gap: '36px',
  },
  content: { display: 'flex', flexDirection: 'column', gap: '36px' },
  filters: { display: 'flex', gap: '8px', maxWidth: '460px' },
  page: {
    display: 'flex',
    flexDirection: 'column',
    gap: '36px',
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: '1080px',
    marginInline: 'auto',
    paddingBlockStart: '16px',
    paddingBlockEnd: '48px',
    paddingInline: '24px',
  },
  scroll: { flex: '1', overflowY: 'auto', minHeight: 0 },
  summary: { cursor: 'pointer', fontSize: '14px', color: cssVar.colorTextSecondary },
  updating: { opacity: 0.55 },
});

/** A page of figures, with what narrows them on top. `updating` dims figures that are about to change. */
export const WidePage = ({
  children,
  filters,
  updating = false,
}: {
  children: ReactNode;
  filters?: ReactNode;
  updating?: boolean;
}) => (
  <div {...stylex.props(styles.scroll)}>
    <div {...stylex.props(styles.page)}>
      {filters && <div {...stylex.props(styles.filters)}>{filters}</div>}
      <div aria-busy={updating} {...stylex.props(styles.content, updating && styles.updating)}>
        {children}
      </div>
    </div>
  </div>
);

/** Lists side by side where there is room. */
export const Columns = ({ children }: { children: ReactNode }) => (
  <div {...stylex.props(styles.columns)}>{children}</div>
);

/** The numbers behind a chart, folded away under it. */
export const AsTable = ({ children }: { children: ReactNode }) => (
  <details>
    <summary {...stylex.props(styles.summary)}>Show as a table</summary>
    {children}
  </details>
);
