import {
  BellRingIcon,
  BookOpenIcon,
  ChartColumnIcon,
  ClipboardCheckIcon,
  CoinsIcon,
  ContactIcon,
  FlaskConicalIcon,
  HeadsetIcon,
  InboxIcon,
  MessagesSquareIcon,
  PlugIcon,
  ScaleIcon,
  ScrollTextIcon,
  UsersIcon,
  WorkflowIcon,
} from 'lucide-react';
import type { RouteObject } from 'react-router';

import { createSurfaceSkeleton } from '@/components/Skeleton/Surface';
import { routeMeta } from '@/spa/router/routeMeta';
import { dynamicElement, ErrorBoundary } from '@/utils/router';

/** The NorthCX screens. Desktop and mobile mount the same tree. */
export const northcxRoutes: RouteObject[] = [
  {
    element: dynamicElement(() => import('@/routes/(main)/inbox'), 'NorthCX > Inbox'),
    errorElement: <ErrorBoundary />,
    handle: {
      meta: routeMeta({
        icon: InboxIcon,
        Skeleton: createSurfaceSkeleton('list'),
        titleKey: 'navigation.inbox',
      }),
    },
    path: 'inbox',
  },
  {
    element: dynamicElement(
      () => import('@/routes/(main)/conversations'),
      'NorthCX > Conversations',
    ),
    errorElement: <ErrorBoundary />,
    handle: {
      meta: routeMeta({
        icon: MessagesSquareIcon,
        Skeleton: createSurfaceSkeleton('list'),
        titleKey: 'navigation.conversations',
      }),
    },
    path: 'conversations',
  },
  {
    element: dynamicElement(() => import('@/routes/(main)/customers'), 'NorthCX > Customers'),
    errorElement: <ErrorBoundary />,
    handle: {
      meta: routeMeta({
        icon: ContactIcon,
        Skeleton: createSurfaceSkeleton('list'),
        titleKey: 'navigation.customers',
      }),
    },
    path: 'customers',
  },
  {
    element: dynamicElement(
      () => import('@/routes/(main)/customer-agents'),
      'NorthCX > Customer Agents',
    ),
    errorElement: <ErrorBoundary />,
    handle: {
      meta: routeMeta({
        icon: HeadsetIcon,
        Skeleton: createSurfaceSkeleton('detail'),
        titleKey: 'navigation.customerAgents',
      }),
    },
    path: 'customer-agents',
  },
  {
    element: dynamicElement(() => import('@/routes/(main)/knowledge'), 'NorthCX > Knowledge'),
    errorElement: <ErrorBoundary />,
    handle: {
      meta: routeMeta({
        icon: BookOpenIcon,
        Skeleton: createSurfaceSkeleton('list'),
        titleKey: 'navigation.customerKnowledge',
      }),
    },
    path: 'knowledge',
  },
  {
    element: dynamicElement(() => import('@/routes/(main)/quality'), 'NorthCX > Quality'),
    errorElement: <ErrorBoundary />,
    handle: {
      meta: routeMeta({
        icon: ClipboardCheckIcon,
        Skeleton: createSurfaceSkeleton('list'),
        titleKey: 'navigation.quality',
      }),
    },
    path: 'quality',
  },
  {
    element: dynamicElement(() => import('@/routes/(main)/alerts'), 'NorthCX > Alerts'),
    errorElement: <ErrorBoundary />,
    handle: {
      meta: routeMeta({
        icon: BellRingIcon,
        Skeleton: createSurfaceSkeleton('list'),
        titleKey: 'navigation.alerts',
      }),
    },
    path: 'alerts',
  },
  {
    element: dynamicElement(() => import('@/routes/(main)/analytics'), 'NorthCX > Analytics'),
    errorElement: <ErrorBoundary />,
    handle: {
      meta: routeMeta({
        icon: ChartColumnIcon,
        Skeleton: createSurfaceSkeleton('list'),
        titleKey: 'navigation.analytics',
      }),
    },
    path: 'analytics',
  },
  {
    element: dynamicElement(() => import('@/routes/(main)/people'), 'NorthCX > People'),
    errorElement: <ErrorBoundary />,
    handle: {
      meta: routeMeta({
        icon: UsersIcon,
        Skeleton: createSurfaceSkeleton('list'),
        titleKey: 'navigation.people',
      }),
    },
    path: 'people',
  },
  {
    element: dynamicElement(() => import('@/routes/(main)/connections'), 'NorthCX > Connections'),
    errorElement: <ErrorBoundary />,
    handle: {
      meta: routeMeta({
        icon: PlugIcon,
        Skeleton: createSurfaceSkeleton('list'),
        titleKey: 'navigation.connections',
      }),
    },
    path: 'connections',
  },
  {
    element: dynamicElement(() => import('@/routes/(main)/costs'), 'NorthCX > AI costs'),
    errorElement: <ErrorBoundary />,
    handle: {
      meta: routeMeta({
        icon: CoinsIcon,
        Skeleton: createSurfaceSkeleton('list'),
        titleKey: 'navigation.costs',
      }),
    },
    path: 'costs',
  },
  {
    element: dynamicElement(() => import('@/routes/(main)/audit-log'), 'NorthCX > Audit log'),
    errorElement: <ErrorBoundary />,
    handle: {
      meta: routeMeta({
        icon: ScrollTextIcon,
        Skeleton: createSurfaceSkeleton('list'),
        titleKey: 'navigation.auditLog',
      }),
    },
    path: 'audit-log',
  },
  {
    element: dynamicElement(() => import('@/routes/(main)/simulations'), 'NorthCX > Simulations'),
    errorElement: <ErrorBoundary />,
    handle: {
      meta: routeMeta({
        icon: FlaskConicalIcon,
        Skeleton: createSurfaceSkeleton('list'),
        titleKey: 'navigation.simulations',
      }),
    },
    path: 'simulations',
  },
  {
    element: dynamicElement(() => import('@/routes/(main)/automations'), 'NorthCX > Automations'),
    errorElement: <ErrorBoundary />,
    handle: {
      meta: routeMeta({
        icon: WorkflowIcon,
        Skeleton: createSurfaceSkeleton('list'),
        titleKey: 'navigation.automations',
      }),
    },
    path: 'automations',
  },
  {
    element: dynamicElement(() => import('@/routes/(main)/policies'), 'NorthCX > Policies'),
    errorElement: <ErrorBoundary />,
    handle: {
      meta: routeMeta({
        icon: ScaleIcon,
        Skeleton: createSurfaceSkeleton('list'),
        titleKey: 'navigation.policies',
      }),
    },
    path: 'policies',
  },
];
