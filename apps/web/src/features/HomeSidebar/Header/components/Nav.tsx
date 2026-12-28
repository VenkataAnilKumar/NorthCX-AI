'use client';

import { Flexbox } from '@lobehub/ui';
import { memo } from 'react';

import SectionTitle, { useSectionTriggerStyle } from '@/features/NavPanel/components/SectionTitle';
import { useNavItemMetrics } from '@/features/NavPanel/density';
import { useNavLayout } from '@/hooks/useNavLayout';

import PinnedNavItem from '../../PinnedNavItem';
import { resolveHeaderItems } from '../headerItems';

const Nav = memo(() => {
  const { topNavItems } = useNavLayout();
  const { panelPaddingInline } = useNavItemMetrics();
  const titleStyle = useSectionTriggerStyle();

  return (
    <Flexbox gap={8} paddingInline={panelPaddingInline} style={{ paddingBlockEnd: 8 }}>
      {resolveHeaderItems(topNavItems).groups.map(({ items, title }) => (
        <Flexbox aria-label={title} gap={1} key={title ?? 'top'} role={title && 'group'}>
          {title && (
            <div style={titleStyle}>
              <SectionTitle>{title}</SectionTitle>
            </div>
          )}
          {items.map((item) => (
            <PinnedNavItem item={item} key={item.key} />
          ))}
        </Flexbox>
      ))}
    </Flexbox>
  );
});

export default Nav;
