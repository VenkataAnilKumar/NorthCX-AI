import { z } from 'zod';

import { wsCompatProcedure } from '@/business/server/trpc-middlewares/workspaceAuth';
import { MessageModel } from '@/database/models/message';
import { TaskSearchRepo } from '@/database/repositories/taskSearch';
import { router } from '@/libs/trpc/lambda';
import { serverDatabase } from '@/libs/trpc/lambda/middleware';
import { createFtsSearchRepo } from '@/server/services/ftsSearch';
import { RECALL_MAX_LIMIT_PER_TYPE, RECALL_TYPES, RecallService } from '@/server/services/recall';

import { getRestrictedKnowledgeBaseIds } from './_helpers/knowledgeBaseAccess';
import { filterViewableMessageRows } from './_helpers/messageReadGuard';

/** Memoizes an async factory so concurrent callers share one initialization. */
const once = <T>(load: () => Promise<T>) => {
  let pending: Promise<T> | undefined;
  return () => (pending ??= load());
};

const searchProcedure = wsCompatProcedure.use(serverDatabase);

/**
 * The unified search router for all entities in the database.
 *
 * Can specify the type of entity to search for.
 */
export const searchRouter = router({
  query: searchProcedure
    .input(
      z.object({
        agentId: z.string().optional(),
        limitPerType: z.number().optional(),
        offset: z.number().optional(),
        query: z.string(),
        type: z
          .enum([
            'agent',
            'chatGroup',
            'topic',
            'file',
            'folder',
            'message',
            'page',
            'memory',
            'knowledgeBase',
            'task',
          ])
          .optional(),
      }),
    )
    .query(async ({ input, ctx }) => {
      const { query, type, limitPerType = 5 } = input;

      // Early return for empty query
      if (!query || query.trim() === '') return [];

      // Build search promises based on type filter
      const searchPromises: Promise<any>[] = [];

      // Database searches (agent, topic, file, folder, message, page, memory)
      if (
        !type ||
        [
          'agent',
          'chatGroup',
          'topic',
          'file',
          'folder',
          'message',
          'page',
          'memory',
          'knowledgeBase',
        ].includes(type)
      ) {
        // Restricted (member No-access) KBs and their linked files/folders/
        // pages must not be discoverable through unified search either —
        // mirror the library-list filter. Only the KB-adjacent types consume
        // the exclusion, so other typed searches skip the extra lookups on
        // this debounced search-as-you-type path.
        const needsKbExclusion =
          !type || ['file', 'folder', 'knowledgeBase', 'page'].includes(type);
        const [excludeKnowledgeBaseIds, ftsSearchRepo] = await Promise.all([
          needsKbExclusion ? getRestrictedKnowledgeBaseIds(ctx) : [],
          createFtsSearchRepo({
            db: ctx.serverDB,
            userId: ctx.userId,
            usage: 'unified_search',
            workspaceId: ctx.workspaceId ?? undefined,
          }),
        ]);
        searchPromises.push(ftsSearchRepo.search({ ...input, excludeKnowledgeBaseIds }));
      }

      // Tasks are not in the full-text index; look them up by identifier/name.
      if (!type || type === 'task') {
        searchPromises.push(
          new TaskSearchRepo(ctx.serverDB, ctx.userId, ctx.workspaceId ?? undefined).search({
            limit: limitPerType,
            query,
          }),
        );
      }

      // Execute searches in parallel and merge results
      const results = await Promise.all(searchPromises);

      // Results arrive pre-ordered per type (topics and messages by recency).
      // The command palette groups results by type, so we keep each source's order
      // instead of re-sorting the merged list by relevance.
      return results.flat();
    }),

  /**
   * History recall for agents and the CLI: messages, topics and pages
   * matching a query inside an optional time window, grouped by type.
   */
  recall: searchProcedure
    .input(
      z.object({
        endDate: z.coerce.date().optional(),
        exact: z.boolean().optional(),
        includeAutomatedPrompts: z.boolean().optional(),
        limitPerType: z.number().int().min(1).max(RECALL_MAX_LIMIT_PER_TYPE).optional(),
        query: z.string(),
        startDate: z.coerce.date().optional(),
        types: z.array(z.enum(RECALL_TYPES)).optional(),
      }),
    )
    .query(async ({ input, ctx }) => {
      const workspaceId = ctx.workspaceId ?? undefined;
      // Dependencies resolve on first use, so a recall never needs
      // the full-text provider (or the restricted-KB lookup) to be available.
      const entitySearch = once(async () => {
        const [excludeKnowledgeBaseIds, repo] = await Promise.all([
          getRestrictedKnowledgeBaseIds(ctx),
          createFtsSearchRepo({
            db: ctx.serverDB,
            userId: ctx.userId,
            usage: 'unified_search',
            workspaceId,
          }),
        ]);
        return { excludeKnowledgeBaseIds, repo };
      });
      const messageModel = once(
        async () =>
          new MessageModel(
            ctx.serverDB,
            ctx.userId,
            workspaceId,
            await createFtsSearchRepo({
              db: ctx.serverDB,
              userId: ctx.userId,
              usage: 'message_search',
              workspaceId,
            }),
          ),
      );

      return new RecallService({
        searchEntities: async (options) => {
          const { excludeKnowledgeBaseIds, repo } = await entitySearch();
          return repo.search({ ...options, excludeKnowledgeBaseIds });
        },
        searchMessages: async (params) => {
          const result = await (await messageModel()).searchByKeyword(params);
          // Workspace ownership matches every member's messages; keep the
          // conversations the caller may view.
          const items = await filterViewableMessageRows(
            { db: ctx.serverDB, userId: ctx.userId, workspaceId },
            result.items,
          );
          return { ...result, items };
        },
      }).recall(input);
    }),
});
