import { Navigate, type RouteObject, useLocation, useParams } from 'react-router';

import { projectChannelRoutes } from '@/business/client/channel/routes';
import {
  projectConversationRouteMeta,
  projectDirectoriesRouteMeta,
  projectGoalsRouteMeta,
  projectHomeRouteMeta,
  projectTasksRouteMeta,
} from '@/features/Projects/routeMeta';
import { projectAcceptanceRoute } from '@/spa/router/projectAcceptanceRoutes';
import { taskListLoader } from '@/spa/router/taskListLoader';
import { dynamicElement, dynamicLayout, ErrorBoundary } from '@/utils/router';

/** Topics used to live under `conversation/`: keep old links and restored tabs working. */
const LegacyProjectConversationRedirect = () => {
  const { topicId } = useParams<{ topicId?: string }>();
  const { hash, search } = useLocation();
  const pathname = topicId ? `../../topic/${topicId}` : '../topic';

  return <Navigate replace relative="path" to={{ hash, pathname, search }} />;
};

/**
 * One project's workspace under `/project/:projectId`: its home, channels, topics, tasks,
 * settings, goals and acceptance. Mounted under the workspace
 * layout in `desktopRouter.shared.tsx`.
 */
export const projectWorkspaceRoute: RouteObject = {
  children: [
    {
      element: dynamicElement(
        () => import('@/routes/(main)/project/[projectId]'),
        'Desktop > Project Home',
        { preloadId: 'project-home' },
      ),
      handle: { meta: projectHomeRouteMeta },
      index: true,
    },
    {
      element: dynamicElement(
        () => import('@/routes/(main)/project/[projectId]/topic'),
        'Desktop > Project Topic',
        { preloadId: 'project-topic' },
      ),
      handle: { meta: projectConversationRouteMeta },
      path: 'topic/:topicId?',
    },
    { element: <LegacyProjectConversationRedirect />, path: 'conversation/:topicId?' },
    ...projectChannelRoutes,
    {
      element: dynamicElement(
        () => import('@/routes/(main)/project/[projectId]/tasks'),
        'Desktop > Project Tasks',
      ),
      handle: { meta: projectTasksRouteMeta },
      loader: taskListLoader,
      path: 'tasks',
    },
    {
      element: dynamicElement(
        () => import('@/routes/(main)/project/[projectId]/settings'),
        'Desktop > Project Working Directories',
        { preloadId: 'project-settings' },
      ),
      handle: { meta: projectDirectoriesRouteMeta },
      path: 'settings/:section?',
    },
    {
      element: dynamicElement(
        () => import('@/routes/(main)/project/[projectId]/goals'),
        'Desktop > Project Goals',
      ),
      handle: { meta: projectGoalsRouteMeta },
      path: 'goals',
    },
    projectAcceptanceRoute,
  ],
  element: dynamicLayout(
    () => import('@/routes/(main)/project/_layout'),
    'Desktop > Project Workspace > Layout',
    { preloadId: 'project' },
  ),
  errorElement: <ErrorBoundary resetPath=".." />,
  path: 'project/:projectId',
};
