'use client';

import { ModalHost, ToastHost, TooltipGroup } from '@lobehub/ui';
import { memo, type PropsWithChildren } from 'react';

import WorkbenchLocale from './WorkbenchLocale';
import WorkbenchTheme from './WorkbenchTheme';

interface WorkbenchShellProps extends PropsWithChildren {
  resources?: Record<string, unknown>;
}

const WorkbenchShell = memo<WorkbenchShellProps>(({ children, resources }) => {
  return (
    <WorkbenchLocale resources={resources}>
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
