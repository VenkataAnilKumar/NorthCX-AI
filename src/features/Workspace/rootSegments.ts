/**
 * First path segments that share the URL namespace with `/:workspaceSlug`.
 *
 * `rootSegments.test.ts` derives both sets from the Web, Electron and mobile
 * route tables and fails when a root route is added without updating them.
 * A root missing here is read as a workspace slug: in-app navigation to it
 * keeps the previous workspace scope and its requests 404.
 */

/**
 * Roots mirrored under `/:workspaceSlug/...` (children of the workspace route).
 * A few, like `billing`, exist only there.
 */
export const WORKSPACE_MIRRORED_ROOT_SEGMENTS: ReadonlySet<string> = new Set([
  'agent',
  'agents',
  'audit-log',
  'billing',
  'channels',
  'community',
  'connections',
  'costs',
  'conversations',
  'customer-agents',
  'customers',
  'group',
  'inbox',
  'knowledge',
  // Formerly `community`, which stays mirrored as a redirect route.
  'marketplace',
  'memory',
  'page',
  'people',
  // Projects were removed; old links must not read as a workspace address.
  'project',
  'projects',
  'quality',
  'alerts',
  'analytics',
  'simulations',
  'automations',
  'policies',
  'resource',
  'settings',
  // An agent-owned skill's own page.
  'skills',
  'task',
  'tasks',
  // A topic opened beside the Home sidebar.
  'topic',
]);

/**
 * Roots outside the SPA route table: Next.js pages, the share micro-app, Cloud
 * business routes, and the retired `/verify`, `/acceptance`, `/goal` and `/goals`
 * that bookmarks and persisted tabs may still hold.
 */
export const OFF_TABLE_ROOT_SEGMENTS: ReadonlySet<string> = new Set([
  'a',
  'acceptance',
  'devtools',
  'embed',
  'goal',
  'goals',
  'invite',
  'share',
  'subscription',
  'verify',
  'waitlist',
]);

/** Every root that is never a workspace slug. */
export const RESERVED_ROOT_SEGMENTS: ReadonlySet<string> = new Set([
  ...WORKSPACE_MIRRORED_ROOT_SEGMENTS,
  ...OFF_TABLE_ROOT_SEGMENTS,
  // Personal-only roots in the SPA route table.
  'me',
  'onboarding',
]);

const FIRST_SEGMENT_REGEX = /^\/([^/?#]+)/;

export const parseRootSegment = (pathname: string): string | null =>
  FIRST_SEGMENT_REGEX.exec(pathname)?.[1] ?? null;
