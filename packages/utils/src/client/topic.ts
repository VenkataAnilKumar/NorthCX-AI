import type {
  ChatTopic,
  ChatTopicMetadata,
  ChatTopicStatus,
  GroupedTopic,
  TimeGroupId,
} from '@northcx/types';
import { getWorkingDirEffectivePath, getWorkingDirSourcePath } from '@northcx/types';
import dayjs from 'dayjs';
import isToday from 'dayjs/plugin/isToday';
import isYesterday from 'dayjs/plugin/isYesterday';

// Initialize dayjs plugins
dayjs.extend(isToday);
dayjs.extend(isYesterday);

/** Time bucket of a timestamp: today, yesterday, this week, this month, a month or a year. */
export const getTimeGroupId = (timestamp: number): TimeGroupId => {
  const date = dayjs(timestamp);
  const now = dayjs();

  if (date.isToday()) {
    return 'today';
  }

  if (date.isYesterday()) {
    return 'yesterday';
  }

  // Within 7 days (excluding today and yesterday)
  const weekAgo = now.subtract(7, 'day');
  if (date.isAfter(weekAgo) && !date.isToday() && !date.isYesterday()) {
    return 'week';
  }

  // Current month (excluding dates already grouped above)
  // Use native month and year comparison
  if (date.month() === now.month() && date.year() === now.year()) {
    return 'month';
  }

  // Other months of the current year
  if (date.year() === now.year()) {
    return `${date.year()}-${(date.month() + 1).toString().padStart(2, '0')}`;
  }

  // Earlier years
  return `${date.year()}`;
};

/** Orders time buckets newest first: the fixed buckets, then months and years. */
export const sortTimeGroups = <T extends { id: string }>(groups: T[]): T[] => {
  const orderMap = new Map<string, number>([
    ['today', 0],
    ['yesterday', 1],
    ['week', 2],
    ['month', 3],
  ]);

  // Set the order of fixed groups

  return groups.sort((a, b) => {
    const orderA = orderMap.get(a.id) ?? Number.MAX_SAFE_INTEGER;
    const orderB = orderMap.get(b.id) ?? Number.MAX_SAFE_INTEGER;

    if (orderA !== Number.MAX_SAFE_INTEGER || orderB !== Number.MAX_SAFE_INTEGER) {
      return orderA - orderB;
    }

    // For year-month and year format groups, sort in descending chronological order
    return b.id.localeCompare(a.id);
  });
};

/**
 * Resolve the timestamp a topic sorts/groups by for the given field. For
 * `updatedAt` this is the server-provided `sortUpdatedAt` (latest message
 * activity), falling back to the raw `updatedAt` when absent — so the sidebar
 * order matches the server ORDER BY and doesn't jump.
 */
export const getTopicSortTime = (topic: ChatTopic, field: 'createdAt' | 'updatedAt'): number =>
  field === 'updatedAt' ? (topic.sortUpdatedAt ?? topic.updatedAt) : topic.createdAt;

// Generic time-based grouping parameterized by field
const groupTopicsByField = (
  topics: ChatTopic[],
  field: 'createdAt' | 'updatedAt',
): GroupedTopic[] => {
  if (!topics.length) return [];

  const sortedTopics = [...topics].sort(
    (a, b) => getTopicSortTime(b, field) - getTopicSortTime(a, field),
  );
  const groupsMap = new Map<TimeGroupId, ChatTopic[]>();

  for (const topic of sortedTopics) {
    const groupId = getTimeGroupId(getTopicSortTime(topic, field));
    const existing = groupsMap.get(groupId);
    if (existing) {
      existing.push(topic);
    } else {
      groupsMap.set(groupId, [topic]);
    }
  }

  const result = Array.from(groupsMap.entries()).map(([id, children]) => ({
    children,
    id,
  }));

  return sortTimeGroups(result);
};

export const groupTopicsByTime = (topics: ChatTopic[]) => groupTopicsByField(topics, 'createdAt');
export const groupTopicsByUpdatedTime = (topics: ChatTopic[]) =>
  groupTopicsByField(topics, 'updatedAt');

// Folder-based grouping
const NO_PROJECT_GROUP_ID = 'no-project';
const PROJECT_GROUP_PREFIX = 'project:';

/**
 * Normalizes folder display names to their shortest distinguishing path suffix.
 *
 * Before:
 * - "/Users/me/Git/northcx/northcx", "/Users/me/work/northcx/northcx"
 *
 * After:
 * - "Git/northcx/northcx", "work/northcx/northcx"
 */
// Extract the final path segment as display name; supports POSIX and Windows separators.
// Expand only colliding names so unrelated private ancestors stay out of the sidebar.
const getProjectName = (
  dir: string,
  segments: string[],
  suffixCounts: Map<string, number>,
): string => {
  // The first unique suffix reveals only as much of the path as needed.
  for (let depth = 1; depth <= segments.length; depth++) {
    const name = segments.slice(-depth).join('/');
    if (suffixCounts.get(name) === 1) return name;
  }

  // Preserve absolute/relative and separator distinctions when all segments match.
  return dir;
};

const normalizeWorkingDirectory = (dir: string): string => dir.trim().replace(/[/\\]+$/, '');

const normalizeOptionalWorkingDirectory = (dir: string | undefined): string | undefined => {
  if (!dir) return undefined;
  const normalized = normalizeWorkingDirectory(dir);
  return normalized || undefined;
};

// Prefer the structured `workingDirectoryConfig`; fall back to the raw
// `workingDirectory`. `workingDirectory` is typed as a string, but a malformed
// topic may have persisted a `WorkingDirConfig` object into it (see #17050).
// Routing the whole thing through the extractor (which accepts `string |
// WorkingDirConfig`) yields the path for either shape instead of crashing
// `normalizeWorkingDirectory` with `dir.trim is not a function`.
export const getTopicMetadataWorkingDirectorySourcePath = (
  metadata?: ChatTopicMetadata,
): string | undefined =>
  normalizeOptionalWorkingDirectory(
    getWorkingDirSourcePath(metadata?.workingDirectoryConfig ?? metadata?.workingDirectory),
  );

export const getTopicMetadataWorkingDirectoryEffectivePath = (
  metadata?: ChatTopicMetadata,
): string | undefined =>
  normalizeOptionalWorkingDirectory(
    getWorkingDirEffectivePath(metadata?.workingDirectoryConfig ?? metadata?.workingDirectory),
  );

export const getTopicWorkingDirectorySourcePath = (topic: ChatTopic): string | undefined =>
  getTopicMetadataWorkingDirectorySourcePath(topic.metadata);

export const getTopicWorkingDirectoryEffectivePath = (topic: ChatTopic): string | undefined =>
  getTopicMetadataWorkingDirectoryEffectivePath(topic.metadata);

/**
 * Groups topics by the folder they work in.
 *
 * Returns `project:{path}` groups, most recent activity first, and `no-project`
 * last. A group is named after its folder, with as much of the path as it takes
 * to tell two folders of the same name apart. The same folder on several
 * machines is one name; each of those groups carries its `deviceId` so the
 * renderer can tell them apart.
 *
 * `localDeviceIds` are the device identities this machine is registered
 * under (its personal device first, then its workspace device): a folder used
 * through any of them is the same folder on disk, so it forms one group keyed
 * by the first id.
 */
export const groupTopicsByProject = (
  topics: ChatTopic[],
  field: 'createdAt' | 'updatedAt',
  { localDeviceIds }: { localDeviceIds?: readonly string[] } = {},
): GroupedTopic[] => {
  if (!topics.length) return [];

  const groupsMap = new Map<string, { children: ChatTopic[]; deviceId?: string; path?: string }>();
  const canonicalDeviceId = (deviceId: string | undefined) =>
    deviceId && localDeviceIds?.includes(deviceId) ? localDeviceIds[0] : deviceId;

  for (const topic of topics) {
    const path = getTopicWorkingDirectorySourcePath(topic);
    const deviceId = path ? canonicalDeviceId(topic.metadata?.boundDeviceId) : undefined;
    const id = path
      ? `${PROJECT_GROUP_PREFIX}${deviceId ? `${deviceId}:` : ''}${path}`
      : NO_PROJECT_GROUP_ID;
    const existing = groupsMap.get(id);
    if (existing) existing.children.push(topic);
    else groupsMap.set(id, { children: [topic], deviceId, path });
  }

  // Sort topics inside each group by chosen field desc
  for (const group of groupsMap.values()) {
    group.children.sort((a, b) => getTopicSortTime(b, field) - getTopicSortTime(a, field));
  }

  // Count suffixes once so a growing list does not compare every pair of paths.
  // Each distinct path counts once: a folder seen on several machines is told
  // apart by its device, not by a longer path.
  const groupsByPath = new Map<string, number>();
  for (const { path } of groupsMap.values()) {
    if (path) groupsByPath.set(path, (groupsByPath.get(path) ?? 0) + 1);
  }
  const suffixCounts = new Map<string, number>();
  for (const path of groupsByPath.keys()) {
    const segments = path.split(/[/\\]+/).filter(Boolean);
    for (let depth = 1; depth <= segments.length; depth++) {
      const suffix = segments.slice(-depth).join('/');
      suffixCounts.set(suffix, (suffixCounts.get(suffix) ?? 0) + 1);
    }
  }
  const groups: GroupedTopic[] = Array.from(groupsMap.entries()).map(
    ([id, { children, deviceId, path }]) => ({
      children,
      ...(deviceId && path && (groupsByPath.get(path) ?? 0) > 1 && { deviceId }),
      id,
      title: path
        ? getProjectName(path, path.split(/[/\\]+/).filter(Boolean), suffixCounts)
        : undefined,
    }),
  );

  return groups.sort((a, b) => {
    if (a.id === NO_PROJECT_GROUP_ID) return 1;
    if (b.id === NO_PROJECT_GROUP_ID) return -1;
    const aTime = a.children[0] ? getTopicSortTime(a.children[0], field) : 0;
    const bTime = b.children[0] ? getTopicSortTime(b.children[0], field) : 0;
    return bTime - aTime;
  });
};

// Device-based grouping
const NO_DEVICE_GROUP_ID = 'no-device';
const DEVICE_GROUP_PREFIX = 'device:';

/**
 * Groups topics by the device they run on (`metadata.boundDeviceId`), most
 * recent activity first. This machine's identities share the `device:` group of
 * the first `localDeviceIds` entry; topics without a device go to `no-device`.
 * Groups carry no title: the renderer names them from its device registry.
 */
export const groupTopicsByDevice = (
  topics: ChatTopic[],
  field: 'createdAt' | 'updatedAt',
  /** This machine's device identities (personal first): one machine, one group. */
  { localDeviceIds }: { localDeviceIds?: readonly string[] } = {},
): GroupedTopic[] => {
  if (!topics.length) return [];

  const groupsMap = new Map<string, ChatTopic[]>();
  for (const topic of topics) {
    const resolved = topic.metadata?.boundDeviceId;
    const deviceId = resolved && localDeviceIds?.includes(resolved) ? localDeviceIds[0] : resolved;
    const id = deviceId ? `${DEVICE_GROUP_PREFIX}${deviceId}` : NO_DEVICE_GROUP_ID;
    const existing = groupsMap.get(id);
    if (existing) {
      existing.push(topic);
    } else {
      groupsMap.set(id, [topic]);
    }
  }

  for (const children of groupsMap.values()) {
    children.sort((a, b) => getTopicSortTime(b, field) - getTopicSortTime(a, field));
  }

  return Array.from(groupsMap.entries())
    .map(([id, children]) => ({ children, id }))
    .sort((a, b) => {
      const aTime = a.children[0] ? getTopicSortTime(a.children[0], field) : 0;
      const bTime = b.children[0] ? getTopicSortTime(b.children[0], field) : 0;
      return bTime - aTime;
    });
};

// The display buckets for status grouping. These are NOT raw `ChatTopicStatus`
// values: the three states that need the user's attention — awaiting a human,
// failed, and an unread completion — collapse into a single `pending` bucket so
// the sidebar surfaces "needs attention" in one place. The remaining buckets map
// 1:1 to a status. The group `id` resolves its title via `groupTitle.byStatus.<id>`.
export type TopicStatusBucket =
  'pending' | 'running' | 'scheduled' | 'active' | 'completed' | 'archived';

// Fixed priority order: `pending` (needs attention) comes first, then running,
// then active; the remaining states fall below. Topics without a status are
// treated as `active`.
//
// The server orders the query by the underlying status priority (see
// `statusSortRank` in `@northcx/database` topic model) so the right page is
// fetched; this only re-buckets that already-ordered page for display. The one
// client-only nuance is `loadingTopicIds` (a topic streaming right now), which
// the server can't know about — see `resolveStatusBucket`. The unread state is
// now a persisted `topics.status === 'unread'`, so it needs no client overlay.
export const STATUS_GROUP_ORDER: TopicStatusBucket[] = [
  'pending',
  'running',
  'scheduled',
  'active',
  'completed',
  'archived',
];

/**
 * Whether the server reports a run in progress on this topic, as far as a
 * topic list row can tell without a local operation.
 *
 * The persisted `running` status is written by the client that starts or
 * follows a run. A run the server starts on its own — `lh topic send`, an API
 * call, a wake-up — only sets `metadata.runningOperation`, so its topic stays
 * `active` until some client opens it. For those rows the list query returns
 * `runStartedAt` only while the operation the marker names is a live top-level
 * run (see `topicRunStartedAtColumn`); the marker check lets a client that
 * settled the run locally (which clears the marker) stop showing it before the
 * next fetch.
 */
export const isTopicRunningOnServer = (
  topic: Pick<ChatTopic, 'metadata' | 'runStartedAt' | 'status'>,
): boolean => {
  if (topic.status === 'running') return true;
  if (topic.status && topic.status !== 'active') return false;
  return topic.runStartedAt != null && !!topic.metadata?.runningOperation;
};

/**
 * Resolve the bucket a topic belongs to. Mirrors the icon precedence in the
 * sidebar `TopicItem`: anything needing attention (`waitingForHuman`, `failed`,
 * or an unread completion `unread`) lands in `pending`; then a topic actively
 * streaming on this client (`loadingTopicIds`, a transient client-only state the
 * server can't see) or persisted as `running` lands in `running`; then the
 * persisted status, defaulting to `active`.
 */
export const resolveStatusBucket = (
  topic: ChatTopic,
  loadingTopicIds?: ReadonlySet<string>,
): TopicStatusBucket => {
  if (topic.status === 'waitingForHuman' || topic.status === 'failed' || topic.status === 'unread')
    return 'pending';
  if (loadingTopicIds?.has(topic.id) || isTopicRunningOnServer(topic)) return 'running';
  // `scheduled` (the backend will run this later — a user-deferred send, or an
  // auto-continue after a rate limit) is its own bucket: it must NOT collapse
  // into `pending`, so users don't read it as "needs manual action".
  if (topic.status === 'scheduled') return 'scheduled';
  const status: ChatTopicStatus = topic.status ?? 'active';
  if (status === 'completed' || status === 'archived') return status;
  return 'active';
};

export const groupTopicsByStatus = (
  topics: ChatTopic[],
  field: 'createdAt' | 'updatedAt',
  loadingTopicIds?: ReadonlySet<string>,
): GroupedTopic[] => {
  if (!topics.length) return [];

  const groupsMap = new Map<TopicStatusBucket, ChatTopic[]>();

  for (const topic of topics) {
    const id = resolveStatusBucket(topic, loadingTopicIds);
    const existing = groupsMap.get(id);
    if (existing) {
      existing.push(topic);
    } else {
      groupsMap.set(id, [topic]);
    }
  }

  // Sort topics inside each group by chosen field desc
  for (const children of groupsMap.values()) {
    children.sort((a, b) => getTopicSortTime(b, field) - getTopicSortTime(a, field));
  }

  // Emit only non-empty groups, in the fixed priority order
  return STATUS_GROUP_ORDER.filter((status) => groupsMap.has(status)).map((status) => ({
    children: groupsMap.get(status)!,
    id: status,
  }));
};
