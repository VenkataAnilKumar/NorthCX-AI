import { cssVar } from '@lobehub/ui/stylex/cssVar.stylex';
import { media } from '@lobehub/ui/stylex/media.stylex';
import * as stylex from '@stylexjs/stylex';

import { densityTokens } from '@/styles/density.stylex';

export const styles = stylex.create({
  container: {
    minWidth: 0,
    maxWidth: '100%',
    overflowX: 'hidden',
    overflowY: 'auto',
    paddingBlockStart: 56,
    paddingBlockEnd: 32,
    paddingInline: { default: 32, [media.md]: 16 },
  },
  tableScroll: { overflowX: 'auto', minWidth: 0, maxWidth: '100%' },
  insights: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: densityTokens['--northcx-density-content-gap'],
  },
  mono: { fontFamily: cssVar.fontFamilyCode, fontVariantNumeric: 'tabular-nums' },
  grid: { display: 'grid', columnGap: 8, rowGap: 2, alignItems: 'center' },
  head: {
    paddingBlock: 6,
    paddingInline: 8,
    fontSize: 12,
    color: cssVar.colorTextSecondary,
  },
  cell: { paddingBlock: 8, paddingInline: 8, borderRadius: cssVar.borderRadius },
  heat: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    borderRadius: cssVar.borderRadius,
    fontFamily: cssVar.fontFamilyCode,
    fontSize: 12,
  },
});
