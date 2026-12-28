import type { RouteObject } from 'react-router';

import { channelRoutes } from '@/business/client/channel/routes';
import { agentsRouteMeta } from '@/features/AgentViewAll/routeMeta';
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

  ...channelRoutes,
];
