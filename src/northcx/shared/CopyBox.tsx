'use client';

import { CopyButton } from '@lobehub/ui';
import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';

const styles = stylex.create({
  box: {
    display: 'flex',
    gap: '8px',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: cssVar.colorBorder,
    borderRadius: '10px',
    paddingBlock: '10px',
    paddingInline: '14px',
    fontFamily: cssVar.fontFamilyCode,
    fontSize: '14px',
    lineHeight: 1.6,
    overflowWrap: 'anywhere',
    whiteSpace: 'pre-wrap',
    backgroundColor: cssVar.colorFillQuaternary,
  },
});

/** Something to paste elsewhere, such as a key. */
export const CopyBox = ({ name, value }: { name: string; value: string }) => (
  <div {...stylex.props(styles.box)}>
    <span>{value}</span>
    <CopyButton aria-label={`Copy the ${name}`} content={value} title={`Copy the ${name}`} />
  </div>
);
