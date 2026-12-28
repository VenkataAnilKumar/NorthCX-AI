'use client';

import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import type { ReactNode } from 'react';

const styles = stylex.create({
  cell: {
    borderBlockEndWidth: '1px',
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: cssVar.colorBorderSecondary,
    paddingBlock: '8px',
    paddingInlineEnd: '12px',
    fontSize: '14px',
    fontWeight: 400,
    textAlign: 'start',
  },
  // The page lets words break anywhere; a short column would split its heading.
  head: {
    overflowWrap: 'normal',
    fontSize: '13px',
    color: cssVar.colorTextSecondary,
    wordBreak: 'normal',
  },
  number: { fontVariantNumeric: 'tabular-nums', textAlign: 'end' },
  table: { width: '100%', borderCollapse: 'collapse' },
});

interface TableProps {
  columns: string[];
  name: string;
  rows: { key: string; values: ReactNode[] }[];
}

/** A name, then numbers. */
export const Table = ({ columns, name, rows }: TableProps) => (
  <table aria-label={name} {...stylex.props(styles.table)}>
    <thead>
      <tr>
        {columns.map((column, i) => (
          <th
            key={column}
            scope={'col'}
            {...stylex.props(styles.cell, styles.head, i > 0 && styles.number)}
          >
            {column}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>
      {rows.map(({ key, values: [first, ...numbers] }) => (
        <tr key={key}>
          <th scope={'row'} {...stylex.props(styles.cell)}>
            {first}
          </th>
          {numbers.map((value, i) => (
            <td key={columns[i + 1]} {...stylex.props(styles.cell, styles.number)}>
              {value}
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
);
