'use client';

import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router';

import { SkillCatalogPageSkeleton } from '@/components/Skeleton/Settings/tabs/SkillCatalog';
import { CONNECTOR_SETTINGS_PATH, SKILL_SETTINGS_PATH } from '@/features/Settings/skill/paths';
import { LegacyMarketplaceRedirect, LegacyPathRedirect } from '@/spa/router/legacyPathRedirect';
import type { RouteMeta } from '@/spa/router/routeMeta';
import { dynamicElement } from '@/utils/router';

/**
 * Marks a route that only redirects (it never paints, so it needs no title or
 * skeleton); the route title and DynamicMeta checks skip it.
 */
export const LEGACY_REDIRECT_HANDLE = { legacyRedirect: true } as const;

const SkillsSkeleton = () => <SkillCatalogPageSkeleton viewMode={'skill'} />;
const ConnectorsSkeleton = () => <SkillCatalogPageSkeleton viewMode={'connector'} />;

const redirect = (path: string, to: string): RouteObject => ({
  element: <LegacyPathRedirect to={to} />,
  handle: LEGACY_REDIRECT_HANDLE,
  path,
});

/**
 * The skills and connectors pages, which draw their own frame, and the old
 * addresses that open them. Mounted under `/settings` and
 * `/:workspaceSlug/settings`, on desktop and mobile; `createMeta` gives each
 * mount its own page title.
 */
export const createToolSettingsRoutes = (
  createMeta: (tab: 'connector' | 'skill', Skeleton: ComponentType) => RouteMeta,
): RouteObject[] => [
  {
    element: dynamicElement(() => import('@/routes/(main)/settings/skill'), 'Settings > Skills', {
      preloadId: 'settings',
    }),
    handle: { meta: createMeta('skill', SkillsSkeleton) },
    path: 'skill',
  },
  {
    element: dynamicElement(
      () => import('@/routes/(main)/settings/connector'),
      'Settings > Connectors',
      { preloadId: 'settings' },
    ),
    handle: { meta: createMeta('connector', ConnectorsSkeleton) },
    path: 'connector',
  },
  redirect('skill/:sub', SKILL_SETTINGS_PATH),
  redirect('connector/:sub', CONNECTOR_SETTINGS_PATH),
  redirect('mcp/:sub?', CONNECTOR_SETTINGS_PATH),
  // Settings of the chat-app bots, GitHub App and Linear integrations, before they were removed.
  redirect('messenger/:sub?', CONNECTOR_SETTINGS_PATH),
  redirect('integrations/:sub?', CONNECTOR_SETTINGS_PATH),
];

/** Pages the removed Marketplace had (`/marketplace/<section>[/:slug]`). */
const MARKETPLACE_SECTIONS = [
  'agent',
  'app',
  'connector',
  'group_agent',
  'mcp',
  'model',
  'org',
  'plugin',
  'provider',
  'skill',
  'user',
  'workspace',
] as const;

/**
 * Old Marketplace addresses (`/marketplace`, before that `/community`), which
 * bookmarks and stored tabs may still hold. Mounted in the shared children, so a
 * `/:workspaceSlug` prefix is kept.
 *
 * Each section is spelled out with static segments: a lone `marketplace/*`
 * splat ranks below `:workspaceSlug/agent/:aid`, which would read
 * `/marketplace/agent/x` as an assistant in a workspace called `marketplace`.
 */
export const legacyMarketplaceRoutes: RouteObject[] = ['marketplace', 'community'].flatMap((root) =>
  [
    root,
    ...MARKETPLACE_SECTIONS.flatMap((section) => [
      `${root}/${section}`,
      `${root}/${section}/:slug`,
      `${root}/${section}/:slug/*`,
    ]),
    `${root}/*`,
  ].map((path) => ({
    element: <LegacyMarketplaceRedirect />,
    handle: LEGACY_REDIRECT_HANDLE,
    path,
  })),
);
