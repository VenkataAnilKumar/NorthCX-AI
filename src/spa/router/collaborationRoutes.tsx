import type { RouteObject } from 'react-router';

import { channelRoutes } from '@/business/client/channel/routes';
import { agentsRouteMeta } from '@/features/AgentViewAll/routeMeta';
import { projectsRouteMeta } from '@/features/Projects/routeMeta';
import { dynamicElement, ErrorBoundary } from '@/utils/router';

export const collaborationRoutes: RouteObject[] = [
  // Agents view-all route (flat list of workspace/private agents)
  {
    children: [
      {
        element: dynamicElement(() => import('@/routes/(main)/agents'), 'Desktop > Agents', {
          preloadId: 'agents',
        }),
        handle: { meta: agentsRouteMeta },
        index: true,
      },
    ],
    errorElement: <ErrorBoundary resetPath=".." />,
    path: 'agents',
  },

  // Projects view-all route
  {
    children: [
      {
        element: dynamicElement(() => import('@/routes/(main)/projects'), 'Desktop > Projects', {
          preloadId: 'projects',
        }),
        handle: { meta: projectsRouteMeta },
        index: true,
      },
    ],
    errorElement: <ErrorBoundary resetPath=".." />,
    path: 'projects',
  },

  ...channelRoutes,
];
