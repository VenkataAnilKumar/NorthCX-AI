'use client';

import { Flexbox } from '@lobehub/ui';
import { memo } from 'react';

import { useNavItemMetrics } from '@/features/NavPanel/density';
import { useNavLayout } from '@/hooks/useNavLayout';

import { resolveHeaderItems } from './Header/headerItems';
import PinnedNavItem from './PinnedNavItem';

/** Files stays above the footer however long the lists above it are. */
const FilesNavItem = memo(() => {
  const { topNavItems } = useNavLayout();
  const { panelPaddingInline } = useNavItemMetrics();
  const { files } = resolveHeaderItems(topNavItems);

  return (
    files && (
      <Flexbox paddingBlock={4} paddingInline={panelPaddingInline}>
        <PinnedNavItem item={files} />
      </Flexbox>
    )
  );
});

export default FilesNavItem;
