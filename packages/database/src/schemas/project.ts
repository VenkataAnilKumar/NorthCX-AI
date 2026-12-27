import type { ProjectStatus, ProjectVisibility } from '@northcx/types';
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgTable,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { idGenerator, randomSlug } from '../utils/idGenerator';
import { softDeleteColumns, timestamps, timestamptz } from './_helpers';
import { agents } from './agent';
import { users } from './user';
import { workspaces } from './workspace';

/**
 * The projects people made before projects were removed. Nothing creates one any more. The rows
 * stay because a conversation, task or memory of a private project may only be shown to the person
 * who made it, and `visibility` here is what says so.
 */
export const projects = pgTable(
  'projects',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => idGenerator('projects'))
      .notNull(),
    slug: varchar('slug', { length: 100 }).$defaultFn(() => randomSlug(3)),
    /**
     * Optional task prefix for this project, for example ACE. Left empty, the
     * project's tasks keep the default prefix of their scope.
     */
    identifier: varchar('identifier', { length: 6 }),
    name: varchar('name', { length: 255 }).notNull(),
    description: text('description'),
    avatar: text('avatar'),

    /**
     * Main agent that coordinates the project's conversations and work. A
     * reusable agent the user picked (NorthCXAI by default), so several projects
     * may share one. Cleared when that agent is deleted; readers fall back to
     * NorthCXAI.
     */
    coordinatorAgentId: text('coordinator_agent_id').references(() => agents.id, {
      onDelete: 'set null',
    }),

    status: text('status').$type<ProjectStatus>().notNull().default('backlog'),
    /**
     * Position in the workspace's (or personal scope's) shared manual project
     * order, ascending. Null until the list is first reordered, so new
     * projects sort first without a backfill. The chosen sort mode (manual /
     * created / updated) is a client-local view setting.
     */
    sortOrder: integer('sort_order'),

    userId: text('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    workspaceId: text('workspace_id').references(() => workspaces.id, { onDelete: 'cascade' }),
    visibility: text('visibility').$type<ProjectVisibility>().notNull().default('public'),

    /**
     * Id of the review that closed the project. The reviews themselves are gone.
     */
    completedReviewId: uuid('completed_review_id'),
    startedAt: timestamptz('started_at'),
    completedAt: timestamptz('completed_at'),
    archivedAt: timestamptz('archived_at'),

    /** Recycle bin — see `schemas/trash.ts`. */
    ...softDeleteColumns(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('projects_slug_user_id_unique')
      .on(t.slug, t.userId)
      .where(sql`${t.workspaceId} IS NULL`),
    uniqueIndex('projects_slug_workspace_id_unique')
      .on(t.workspaceId, t.slug)
      .where(sql`${t.workspaceId} IS NOT NULL`),
    uniqueIndex('projects_identifier_user_id_unique')
      .on(t.identifier, t.userId)
      .where(sql`${t.workspaceId} IS NULL`),
    uniqueIndex('projects_identifier_workspace_id_unique')
      .on(t.workspaceId, t.identifier)
      .where(sql`${t.workspaceId} IS NOT NULL`),
    index('projects_user_id_idx').on(t.userId),
    index('projects_workspace_id_idx').on(t.workspaceId),
    index('projects_user_id_sort_order_idx').on(t.userId, t.sortOrder),
    index('projects_workspace_id_sort_order_idx').on(t.workspaceId, t.sortOrder),
    index('projects_workspace_visibility_idx').on(t.workspaceId, t.visibility, t.userId),
    index('projects_status_updated_at_idx').on(t.status, t.updatedAt),
    index('projects_coordinator_agent_id_idx').on(t.coordinatorAgentId),
    check(
      'projects_completed_requires_human_review',
      sql`${t.status} <> 'completed' OR (${t.completedReviewId} IS NOT NULL AND ${t.completedAt} IS NOT NULL)`,
    ),
  ],
);
