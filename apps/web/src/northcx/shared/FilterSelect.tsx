'use client';

import { Select, type SelectProps } from '@lobehub/ui';
import * as stylex from '@stylexjs/stylex';

const styles = stylex.create({
  filter: { display: 'block', flex: '1', minWidth: 0, position: 'relative' },
  name: {
    clipPath: 'inset(50%)',
    overflow: 'hidden',
    position: 'absolute',
    width: '1px',
    height: '1px',
    whiteSpace: 'nowrap',
  },
});

/** The library's Select drops `aria-label`, so its name comes from a label around it. */
export const FilterSelect = ({ name, ...props }: SelectProps & { name: string }) => (
  <label {...stylex.props(styles.filter)}>
    <span {...stylex.props(styles.name)}>{name}</span>
    <Select {...props} style={{ width: '100%' }} />
  </label>
);
