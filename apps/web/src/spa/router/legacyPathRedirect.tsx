'use client';

import { memo } from 'react';
import { Navigate, useLocation, useParams } from 'react-router';

import { CONNECTOR_SETTINGS_PATH, SKILL_SETTINGS_PATH } from '@/features/Settings/skill/paths';

interface RedirectTargetOptions {
  hash?: string;
  search?: string;
  workspaceSlug?: string;
}

/**
 * Builds the destination of a retired URL. Unlike `redirectElement`, it keeps
 * the query and hash (`?open=mcp-connector:…`, `?skill=…`) so deep links keep
 * opening the same detail, and re-applies the `/:workspaceSlug` prefix the old
 * URL carried so the workspace scope is preserved.
 */
export const buildLegacyRedirectPath = (
  to: string,
  { hash = '', search = '', workspaceSlug }: RedirectTargetOptions = {},
): string => {
  const pathname = workspaceSlug ? `/${workspaceSlug}${to}` : to;

  return `${pathname}${search}${hash}`;
};

/** Where each removed Marketplace section leads. Sections with no replacement open Home. */
const MARKETPLACE_SECTION_TARGETS: Record<string, string> = {
  app: CONNECTOR_SETTINGS_PATH,
  connector: CONNECTOR_SETTINGS_PATH,
  mcp: CONNECTOR_SETTINGS_PATH,
  plugin: CONNECTOR_SETTINGS_PATH,
  skill: SKILL_SETTINGS_PATH,
};

/**
 * `[/:slug]/marketplace/<section>/…` (or `community`, its earlier name) → the
 * settings page that took the section over. The query survives there, so an
 * `?open=` link still opens its detail.
 */
export const buildLegacyMarketplaceRedirectPath = (
  pathname: string,
  options: RedirectTargetOptions = {},
): string => {
  const [, section] = pathname
    .split('/')
    .filter(Boolean)
    .slice(options.workspaceSlug ? 1 : 0);
  const to = section ? MARKETPLACE_SECTION_TARGETS[section] : CONNECTOR_SETTINGS_PATH;
  if (to) return buildLegacyRedirectPath(to, options);

  return options.workspaceSlug ? `/${options.workspaceSlug}` : '/';
};

/** Redirects a retired path to `to` (absolute, without the workspace prefix). */
export const LegacyPathRedirect = memo<{ to: string }>(({ to }) => {
  const { hash, search } = useLocation();
  const { workspaceSlug } = useParams();

  return <Navigate replace to={buildLegacyRedirectPath(to, { hash, search, workspaceSlug })} />;
});

LegacyPathRedirect.displayName = 'LegacyPathRedirect';

/**
 * `/agent/:aid/channel-topic/:topicId`: Channel runs now open at the Agent's topic URL
 * (`/agent/:aid/:topicId`), so older links land there.
 */
export const LegacyChannelRunTopicRedirect = memo(() => {
  const { hash, search } = useLocation();
  const { aid, topicId, workspaceSlug } = useParams();

  return (
    <Navigate
      replace
      to={buildLegacyRedirectPath(`/agent/${aid}/${topicId}`, { hash, search, workspaceSlug })}
    />
  );
});

LegacyChannelRunTopicRedirect.displayName = 'LegacyChannelRunTopicRedirect';

/**
 * The standalone `/memory` pages moved under personal Settings. Memory has no
 * workspace scope, so a `/:workspaceSlug/memory` link drops the prefix.
 */
export const LegacyMemoryRedirect = memo<{ to: string }>(({ to }) => {
  const { hash, search } = useLocation();

  return <Navigate replace to={buildLegacyRedirectPath(to, { hash, search })} />;
});

LegacyMemoryRedirect.displayName = 'LegacyMemoryRedirect';

/** Mounted on the old Marketplace addresses. */
export const LegacyMarketplaceRedirect = memo(() => {
  const { hash, pathname, search } = useLocation();
  const { workspaceSlug } = useParams();

  return (
    <Navigate
      replace
      to={buildLegacyMarketplaceRedirectPath(pathname, { hash, search, workspaceSlug })}
    />
  );
});

LegacyMarketplaceRedirect.displayName = 'LegacyMarketplaceRedirect';
