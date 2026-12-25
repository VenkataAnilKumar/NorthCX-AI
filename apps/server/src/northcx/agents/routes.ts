import { z } from 'zod';

import { call, id, proceduresFor, version } from '@/server/northcx/shared/procedures';

import { AgentsApi } from './api';

const { connectedProcedure, personProcedure } = proceduresFor(AgentsApi);

/** NorthCX checks a definition strictly and says what is wrong with it, so the parts are passed on as they are. */
const agentSpec = z.looseObject({
  id,
  instructions: z.string().min(1).max(50_000),
  tools: z.array(z.string().max(200)).max(200),
});

export const agentsRoutes = {
  actions: connectedProcedure.query(({ ctx }) => call(ctx.northcx.actions)),

  agentDrafts: connectedProcedure.query(({ ctx }) => call(ctx.northcx.agentDrafts)),

  agentTemplates: connectedProcedure.query(({ ctx }) => call(ctx.northcx.agentTemplates)),

  draftSummary: connectedProcedure
    .input(z.object({ id }))
    .query(({ ctx, input }) => call(() => ctx.northcx.draftSummary(input.id))),

  createAgent: personProcedure
    .input(
      z.object({
        id: z.string().regex(/^[a-z][\d_a-z-]{1,39}$/),
        note: z.string().max(1000),
        params: z.record(z.string().max(100), z.string().max(1000)),
        template: id,
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.createAgent(input))),

  agentVersion: connectedProcedure
    .input(z.object({ id, version }))
    .query(({ ctx, input }) => call(() => ctx.northcx.agentVersion(input.id, input.version))),

  agentVersions: connectedProcedure
    .input(z.object({ id }))
    .query(({ ctx, input }) => call(() => ctx.northcx.agentVersions(input.id))),

  liveAgent: connectedProcedure
    .input(z.object({ id }))
    .query(({ ctx, input }) => call(() => ctx.northcx.liveAgent(input.id))),

  releaseAgent: personProcedure
    .input(z.object({ environment: z.enum(['production', 'staging']), id, version }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.releaseAgent(input.id, input.version, input.environment)),
    ),

  decideRelease: personProcedure
    .input(
      z.object({
        decision: z.enum(['approve', 'cancel', 'reject']),
        id,
        note: z.string().trim().max(300).optional(),
      }),
    )
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.decideRelease(input.id, input.decision, input.note)),
    ),

  releaseRequests: connectedProcedure
    .input(z.object({ agent: id.optional() }))
    .query(({ ctx, input }) => call(() => ctx.northcx.releaseRequests(input.agent))),

  releaseChecklist: connectedProcedure
    .input(z.object({ id, version }))
    .query(({ ctx, input }) => call(() => ctx.northcx.releaseChecklist(input.id, input.version))),

  rollBackAgent: personProcedure
    .input(z.object({ id, toVersion: version.optional() }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.rollBackAgent(input.id, input.toVersion))),

  saveAgent: personProcedure
    .input(z.object({ note: z.string().trim().max(1000).optional(), spec: agentSpec }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.saveAgent(input.spec, input.note))),

  tryAgent: personProcedure
    .input(
      z.object({
        history: z
          .array(
            z.object({ role: z.enum(['assistant', 'user']), text: z.string().min(1).max(8000) }),
          )
          .max(40),
        message: z.string().trim().min(1).max(8000),
        spec: agentSpec,
      }),
    )
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.tryAgent(input.spec, input.history, input.message)),
    ),

  agents: connectedProcedure.query(({ ctx }) => call(ctx.northcx.agents)),

  overview: connectedProcedure.query(({ ctx }) => call(ctx.northcx.overview)),
};
