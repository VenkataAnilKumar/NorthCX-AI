'use client';

import { ModalHost, ToastHost, TooltipGroup } from '@lobehub/ui';
import { memo, type PropsWithChildren } from 'react';

import WorkbenchLocale from './WorkbenchLocale';
import WorkbenchTheme from './WorkbenchTheme';

const WorkbenchShell = memo<PropsWithChildren>(({ children }) => {
  return (
    <WorkbenchLocale>
      <WorkbenchTheme>
        <TooltipGroup layoutAnimation={false}>{children}</TooltipGroup>
        <ModalHost />
        <ToastHost />
      </WorkbenchTheme>
    </WorkbenchLocale>
  );
});

WorkbenchShell.displayName = 'WorkbenchShell';

export default WorkbenchShell;
