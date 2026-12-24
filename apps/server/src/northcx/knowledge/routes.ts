import { TRPCError } from '@trpc/server';
import { z } from 'zod';

import { call, id, proceduresFor } from '@/server/northcx/shared/procedures';

import { KnowledgeApi } from './api';

const { connectedProcedure, personProcedure } = proceduresFor(KnowledgeApi);

const documentId = z.object({ externalId: id, sourceId: id });

/** Days until a source's documents count as out of date. */
const staleDays = z.number().int().min(1).max(3650);

const website = z.object({
  includePaths: z.array(z.string().max(200)).max(20),
  maxPages: z.number().int().min(1).max(200),
  prune: z.boolean(),
  url: z.string().trim().min(8).max(500),
});

/** NorthCX takes files of up to 10 MB; base64 makes that a third longer. */
const MAX_FILE_BASE64 = Math.ceil((10 * 1024 * 1024) / 3) * 4;

export const knowledgeRoutes = {
  deleteDocument: personProcedure
    .input(documentId)
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.deleteDocument(input.sourceId, input.externalId)),
    ),

  deleteKnowledgeSource: personProcedure
    .input(z.object({ id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.deleteKnowledgeSource(input.id))),

  changeKnowledgeSource: personProcedure
    .input(
      z.object({
        id,
        name: z.string().trim().min(1).max(200),
        staleAfterDays: staleDays.nullable(),
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.changeKnowledgeSource(input))),

  createKnowledgeSource: personProcedure
    .input(
      z.object({
        id,
        name: z.string().trim().min(1).max(200),
        staleAfterDays: staleDays.optional(),
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.createKnowledgeSource(input))),

  deleteSchedule: personProcedure
    .input(z.object({ id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.deleteSchedule(input.id))),

  document: connectedProcedure
    .input(documentId)
    .query(({ ctx, input }) => call(() => ctx.northcx.document(input.sourceId, input.externalId))),

  documents: connectedProcedure
    .input(z.object({ sourceId: id.optional(), stale: z.boolean().optional() }))
    .query(({ ctx, input }) => call(() => ctx.northcx.documents(input))),

  enableSchedule: personProcedure
    .input(z.object({ enabled: z.boolean(), id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.enableSchedule(input.id, input.enabled))),

  importFile: personProcedure
    .input(
      z.object({
        base64: z.string().max(MAX_FILE_BASE64),
        filename: z.string().min(1).max(255),
        sourceId: id,
      }),
    )
    .mutation(({ ctx, input }) =>
      call(() =>
        ctx.northcx.importFile(
          input.sourceId,
          input.filename,
          new Uint8Array(Buffer.from(input.base64, 'base64')),
        ),
      ),
    ),

  knowledgeSources: connectedProcedure.query(({ ctx }) => call(ctx.northcx.knowledgeSources)),

  readWebsite: personProcedure
    .input(website.extend({ sourceId: id }))
    .mutation(({ ctx, input: { sourceId, ...settings } }) =>
      call(() => ctx.northcx.readWebsite(sourceId, settings)),
    ),

  saveDocument: personProcedure
    .input(
      documentId.extend({
        text: z.string().max(500_000),
        title: z.string().trim().min(1).max(300),
        url: z.string().trim().max(2000).optional(),
      }),
    )
    .mutation(({ ctx, input: { externalId, sourceId, ...content } }) => {
      if (!content.text.trim())
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Write the document’s text first.' });
      return call(() => ctx.northcx.saveDocument(sourceId, externalId, content));
    }),

  scheduleWebsite: personProcedure
    .input(website.extend({ everyHours: z.number().min(1).max(720), sourceId: id }))
    .mutation(({ ctx, input: { everyHours, sourceId, ...settings } }) =>
      call(() => ctx.northcx.scheduleWebsite(sourceId, settings, everyHours)),
    ),

  searchIndex: connectedProcedure.query(({ ctx }) => call(ctx.northcx.searchIndex)),

  searchKnowledge: connectedProcedure
    .input(z.object({ question: z.string().trim().min(2).max(300), sourceId: id.optional() }))
    .query(({ ctx, input }) =>
      call(() => ctx.northcx.searchKnowledge(input.question, input.sourceId)),
    ),

  websites: connectedProcedure.query(({ ctx }) => call(ctx.northcx.websites)),
};
