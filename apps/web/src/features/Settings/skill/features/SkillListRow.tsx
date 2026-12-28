'use client';

import { Block, Center, cssVar, Flexbox, Text } from '@lobehub/ui';
import { cssVar as sxVar } from '@lobehub/ui/stylex/cssVar.stylex';
import * as stylex from '@stylexjs/stylex';
import { memo, type ReactNode } from 'react';

import { useInterfaceDensity } from '@/styles/density';
import { densityVars } from '@/styles/densityVars';

const styles = stylex.create({
  // A borderless row in a two-column catalog (the Codex Plugins row): a 36px
  // tile with a hairline border and the base radius identifies an entry,
  // whitespace separates entries, the trailing slot is its one action (`+` or `⋯`).
  iconTile: {
    backgroundColor: sxVar.colorBgContainer,
    borderColor: sxVar.colorBorderSecondary,
    borderRadius: sxVar.borderRadius,
    borderStyle: 'solid',
    borderWidth: 1,
    flex: 'none',
    height: 36,
    overflow: 'hidden',
    width: 36,
  },
  // Compact page row: 6px padding around a 32px tile and a 20 + 2 + 18px text stack → 52px.
  iconTileCompact: {
    height: 32,
    width: 32,
  },
  row: {
    minHeight: 64,
    minWidth: 0,
  },
  rowCompact: {
    minHeight: 48,
  },
  trailing: {
    alignItems: 'center',
    display: 'flex',
    flex: 'none',
    gap: 8,
  },
});

interface SkillListRowProps {
  /** Feedback line (connect error, ask an admin). */
  description?: ReactNode;
  extra?: ReactNode;
  icon: () => ReactNode;
  onClick?: () => void;
  /** What the connector does. */
  summary?: ReactNode;
  title: string;
}

/** A borderless row in the two-column skills and connectors lists. */
const SkillListRow = memo<SkillListRowProps>(
  ({ description, extra, icon: IconNode, onClick, summary, title }) => {
    const compact = useInterfaceDensity() === 'compact';

    return (
      <Block
        horizontal
        align={'center'}
        {...stylex.props(styles.row, compact && styles.rowCompact)}
        clickable={!!onClick}
        gap={12}
        paddingBlock={densityVars.spaceSm}
        paddingInline={12}
        variant={'borderless'}
        onClick={onClick}
      >
        <Center {...stylex.props(styles.iconTile, compact && styles.iconTileCompact)}>
          <IconNode />
        </Center>
        <Flexbox flex={1} gap={2} style={{ minWidth: 0 }}>
          <Text
            ellipsis
            fontSize={compact ? 13 : undefined}
            lineHeight={compact ? '20px' : undefined}
            weight={500}
          >
            {title}
          </Text>
          {summary && (
            <Text
              ellipsis
              color={cssVar.colorTextSecondary}
              fontSize={compact ? 12 : cssVar.fontSize}
              lineHeight={compact ? '18px' : undefined}
            >
              {summary}
            </Text>
          )}
          {description}
        </Flexbox>
        {/* Row actions stop their own clicks, so they never open the detail. */}
        {extra && <div {...stylex.props(styles.trailing)}>{extra}</div>}
      </Block>
    );
  },
);

SkillListRow.displayName = 'SkillListRow';

export default SkillListRow;
