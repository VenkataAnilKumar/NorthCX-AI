'use client';

import { memo } from 'react';

import NavItem from '@/features/NavPanel/components/NavItem';
import { useWorkspaceAwareNavigate } from '@/features/Workspace/useWorkspaceAwareNavigate';
import WorkspaceLink from '@/features/Workspace/WorkspaceLink';
import { useActiveTabKey } from '@/hooks/useActiveTabKey';
import type { NavItem as NavItemType } from '@/hooks/useNavLayout';
import { isModifierClick } from '@/utils/navigation';

import { isNavItemActive } from './Body/MoreNavItem';

/** A sidebar row that cannot be moved or hidden. */
const PinnedNavItem = memo<{ item: NavItemType }>(({ item }) => {
  const tab = useActiveTabKey();
  const navigate = useWorkspaceAwareNavigate();

  return (
    <WorkspaceLink
      to={item.url!}
      onClick={(e) => {
        if (isModifierClick(e)) return;
        e.preventDefault();
        navigate(item.url!);
      }}
    >
      <NavItem active={isNavItemActive(item, tab)} icon={item.icon} title={item.title} />
    </WorkspaceLink>
  );
});

export default PinnedNavItem;
