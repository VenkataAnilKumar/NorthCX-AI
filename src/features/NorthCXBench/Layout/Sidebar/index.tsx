'use client';

import { memo } from 'react';

import NavPanelPortal from '@/features/NavPanel/NavPanelPortal';
import Content from '@/features/NorthCXBench/Layout/Sidebar/Content';

const Sidebar = memo(() => (
  <NavPanelPortal navKey="eval">
    <Content />
  </NavPanelPortal>
));

export default Sidebar;
