/**
 * Linear integration domain: a NorthCX user's OAuth connection to a Linear
 * organization.
 */

/** `{ accessToken, refreshToken? }` as stored encrypted in `linear_connections.credentials`. */
export interface LinearConnectionCredentials {
  accessToken: string;
  refreshToken?: string;
}

/** Display facts about the organization and the person who connected it. */
export interface LinearConnectionMetadata {
  /** Avatar of the Linear user who authorized the connection. */
  actorAvatarUrl?: string;
  organizationLogoUrl?: string;
  /** OAuth scopes Linear granted. */
  scopes?: string[];
}

// ── Issue sync (Linear → NorthCX Task, one way) ──────────

/** Linear's workflow state categories; every team's custom states map onto one. */
export const LINEAR_ISSUE_STATE_TYPES = [
  'triage',
  'backlog',
  'unstarted',
  'started',
  'completed',
  'canceled',
] as const;
export type LinearIssueStateType = (typeof LINEAR_ISSUE_STATE_TYPES)[number];

/** Providers a task can be linked to through `task_external_links`. */
export type TaskExternalProvider = 'linear';

/** Facts about the linked Linear issue kept on the link row, for display only. */
export interface LinearIssueLinkMetadata {
  /**
   * The Linear archive the task already took up. Each archive applies once, so
   * a task restored in NorthCX stays restored while the issue stays archived.
   * Gone once Linear restores the issue, so archiving it again applies again.
   */
  appliedArchivedAt?: string;
  assigneeName?: string;
  /**
   * The issue's comments were read and copied at least once. A closed task
   * whose issue left a rule's filter is caught up only until this is set.
   * Sync bookkeeping, not display: a display refresh keeps it.
   */
  commentsSynced?: boolean;
  labels?: string[];
  projectName?: string;
  stateName?: string;
  stateType?: LinearIssueStateType;
  /**
   * Linear comments already copied onto the task, so syncing again adds only
   * new ones. Sync bookkeeping, not display: a display refresh keeps it.
   */
  syncedCommentIds?: string[];
  /**
   * The issue's Linear labels (lowercased names) when they were last applied to
   * the task. A sync applies only what changed in Linear since, so a label removed
   * from the task in NorthCX stays removed. One added there stays too, unless a
   * grouped label Linear adds replaces it as its sibling. Sync bookkeeping, not
   * display: a display refresh keeps it.
   */
  syncedLabels?: string[];
  teamKey?: string;
}

/** Why an issue was left alone. */
export type LinearSyncSkipReason =
  /** Linear archived it, but the task has a live schedule or heartbeat; a later run retries. */
  | 'live'
  /** Linear closed it, but the task is running; it is not interrupted. */
  | 'running'
  /** The linked task is in the trash or no longer visible to the caller. */
  | 'unavailable'
  /** Closed in Linear and never imported, so there is nothing to close. */
  | 'closed'
  /** Writing the task failed; the next sync retries it. */
  | 'failed'
  /** The task was synced, but its Linear comments were not; the next sync retries them. */
  | 'commentsFailed'
  /** The task was synced, but its Linear labels were not; the next sync retries them. */
  | 'labelsFailed'
  /** Picked for import, but Linear no longer returns it (deleted, or not visible). */
  | 'missing';

export interface LinearSyncResult {
  /** Tasks archived because their issue was archived in Linear. Absent in older results. */
  archived?: number;
  /** Tasks closed because their issue was completed or canceled in Linear. */
  closed: number;
  /** Linear comments copied onto tasks as task comments. Absent in older results. */
  commentsImported?: number;
  created: number;
  /** Tasks edited in NorthCX, so their name, instruction and priority were kept. */
  keptLocalEdits: number;
  /** Tasks whose labels changed to follow Linear. Absent in older results. */
  labelsSynced?: number;
  /** The first skipped issues with why; `skippedCount` holds the full count. */
  skipped: { identifier: string; reason: LinearSyncSkipReason }[];
  /** Every skipped issue, including those past the `skipped` list. Absent in older results. */
  skippedCount?: number;
  /**
   * More issues matched than one run imports. A rule run continues on its own
   * until this clears; it stays set only when the run stopped early.
   */
  truncated: boolean;
  unchanged: number;
  updated: number;
}
