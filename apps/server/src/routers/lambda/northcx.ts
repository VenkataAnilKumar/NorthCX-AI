import type { NorthCXStatus } from '@northcx/types';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';

import { ConnectorModel } from '@/database/models/connector';
import {
  ConnectorMcpConnectionType,
  ConnectorSourceType,
  ConnectorStatus,
} from '@/database/schemas';
import { getNorthCXEnv } from '@/envs/northcx';
import { authedProcedure, router } from '@/libs/trpc/lambda';
import { trpc } from '@/libs/trpc/lambda/init';
import { serverDatabase } from '@/libs/trpc/lambda/middleware';
import { KeyVaultsGateKeeper } from '@/server/modules/KeyVaultsEncrypt';
import { NorthCXError, northcxMcpUrl, NorthCXService } from '@/server/services/northcx';

import { isPersonSession } from './vault';

const CONNECTOR = 'northcx';

const CODES: Record<number, TRPCError['code']> = {
  400: 'BAD_REQUEST',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'BAD_REQUEST',
  429: 'TOO_MANY_REQUESTS',
  503: 'SERVICE_UNAVAILABLE',
};

const call = async <T>(run: () => Promise<T>): Promise<T> => {
  try {
    return await run();
  } catch (error) {
    if (!(error instanceof NorthCXError)) throw error;
    // Never pass 401 on: this app reads it as its own session having ended.
    if (error.status === 401)
      throw new TRPCError({
        code: 'PRECONDITION_FAILED',
        message: 'NorthCX does not accept your access key. Connect again with a valid one.',
      });
    throw new TRPCError({
      cause: error,
      code: CODES[error.status] ?? 'INTERNAL_SERVER_ERROR',
      message: error.message,
    });
  }
};

/**
 * The person's own NorthCX access key, kept encrypted on their personal
 * `northcx` connector, so the chat tools and these screens share one
 * connection and NorthCX's audit log names the person. The key is only ever
 * sent to the address the operator set.
 */
const northcxProcedure = authedProcedure.use(serverDatabase).use(async ({ ctx, next }) => {
  const baseUrl = getNorthCXEnv().NORTHCX_API_URL;
  const gateKeeper = await KeyVaultsGateKeeper.initWithEnvKey();
  const connectorModel = new ConnectorModel(ctx.serverDB, ctx.userId, undefined, gateKeeper);
  const connector = baseUrl ? await connectorModel.findScopedByIdentifier(CONNECTOR) : null;
  const key =
    baseUrl &&
    connector?.mcpServerUrl === northcxMcpUrl(baseUrl) &&
    connector.credentials?.type === 'bearer'
      ? connector.credentials.token
      : undefined;

  return next({
    ctx: {
      baseUrl,
      connector,
      connectorModel,
      northcx: baseUrl && key ? new NorthCXService(baseUrl, key) : undefined,
    },
  });
});

/** Never an API key or an agent's own login: an agent must not decide what waits for a person, or change what agents answer from. */
const requirePerson = trpc.middleware(({ ctx, next }) => {
  if (!isPersonSession(ctx))
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Only a signed-in person can do this.' });
  return next();
});

const notConfigured = () =>
  new TRPCError({
    code: 'PRECONDITION_FAILED',
    message: 'NORTHCX_API_URL is not set on this server.',
  });

const connectedProcedure = northcxProcedure.use(async ({ ctx, next }) => {
  if (!ctx.baseUrl) throw notConfigured();
  if (!ctx.northcx)
    throw new TRPCError({ code: 'PRECONDITION_FAILED', message: 'Connect NorthCX first.' });
  return next({ ctx: { northcx: ctx.northcx } });
});

/** For anything that changes NorthCX, or that opens a customer's record. */
const personProcedure = connectedProcedure.use(requirePerson);

const id = z.string().min(1).max(200);
const customer = z.union([
  z.strictObject({ customerId: z.string().trim().min(1).max(200) }),
  z.strictObject({ sessionId: id }),
]);
const documentId = z.object({ externalId: id, sourceId: id });
/** Days until a source's documents count as out of date. */
const staleDays = z.number().int().min(1).max(3650);
const website = z.object({
  includePaths: z.array(z.string().max(200)).max(20),
  maxPages: z.number().int().min(1).max(200),
  prune: z.boolean(),
  url: z.string().trim().min(8).max(500),
});

/** NorthCX checks the rules themselves and says what is wrong with one. */
const scorecard = z.object({
  criteria: z
    .array(
      z.object({
        check: z.string().max(40),
        id: z.string().max(30),
        label: z.string().max(120),
        n: z.number().int().optional(),
        phrases: z.array(z.string().max(80)).max(20).optional(),
        weight: z.number().int(),
      }),
    )
    .min(1)
    .max(20),
  passMark: z.number().min(1).max(100),
  sample: z.number().min(0).max(1),
});

const version = z.number().int().min(1);

/** NorthCX checks the steps themselves and says what is wrong with one. A webhook, which brings a secret with it, is not offered here. */
const automation = z.object({
  description: z.string().max(500).optional(),
  id: z.string().min(3).max(40),
  limits: z.object({ maxSeconds: z.number().int() }).optional(),
  name: z.string().trim().min(3).max(80),
  steps: z
    .array(z.looseObject({ id: z.string().max(30), kind: z.string().max(20) }))
    .min(1)
    .max(10),
  trigger: z.object({
    event: z.string().max(60).optional(),
    everyHours: z.number().optional(),
    type: z.enum(['event', 'manual', 'schedule']),
    when: z.string().max(500).optional(),
  }),
});

/** NorthCX checks a definition strictly and says what is wrong with it, so the parts are passed on as they are. */
const agentSpec = z.looseObject({
  id,
  instructions: z.string().min(1).max(50_000),
  tools: z.array(z.string().max(200)).max(200),
});

const testName = z.string().regex(/^[\w.-]{1,120}$/);

/** NorthCX checks a test strictly and says what is wrong with it, so the parts are passed on as they are. */
const test = z.looseObject({
  agent: id,
  name: testName,
  turns: z.array(z.record(z.string(), z.unknown())).min(1).max(50),
});

/** NorthCX takes files of up to 10 MB; base64 makes that a third longer. */
const MAX_FILE_BASE64 = Math.ceil((10 * 1024 * 1024) / 3) * 4;

export const northcxRouter = router({
  addCoachingNote: personProcedure
    .input(
      z.object({
        about: z.string().trim().min(2).max(80),
        note: z.string().trim().min(5).max(300),
        sessionId: id,
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.addCoachingNote(input))),

  actions: connectedProcedure.query(({ ctx }) => call(ctx.northcx.actions)),

  agentVersion: connectedProcedure
    .input(z.object({ id, version }))
    .query(({ ctx, input }) => call(() => ctx.northcx.agentVersion(input.id, input.version))),

  answerAutomationRun: personProcedure
    .input(z.object({ approve: z.boolean(), id, note: z.string().trim().max(300).optional() }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.answerAutomationRun(input.id, input.approve, input.note)),
    ),

  automation: connectedProcedure
    .input(z.object({ id }))
    .query(({ ctx, input }) => call(() => ctx.northcx.automation(input.id))),

  automationCatalog: connectedProcedure.query(({ ctx }) =>
    call(() => ctx.northcx.automationCatalog()),
  ),

  automationRun: connectedProcedure
    .input(z.object({ id }))
    .query(({ ctx, input }) => call(() => ctx.northcx.automationRun(input.id))),

  automationRuns: connectedProcedure
    .input(z.object({ id }))
    .query(({ ctx, input }) => call(() => ctx.northcx.automationRuns(input.id))),

  automations: connectedProcedure.query(({ ctx }) => call(() => ctx.northcx.automations())),

  changeAutomation: personProcedure
    .input(
      z.object({
        action: z.enum(['approve', 'pause', 'propose', 'reject', 'resume', 'retire']),
        id,
        note: z.string().trim().max(300).optional(),
      }),
    )
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.changeAutomation(input.id, input.action, input.note)),
    ),

  runAutomation: personProcedure
    .input(z.object({ id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.runAutomation(input.id))),

  saveAutomation: personProcedure
    .input(z.object({ definition: automation, isNew: z.boolean() }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.saveAutomation(input.definition, input.isNew)),
    ),

  switchAutomations: personProcedure
    .input(z.object({ enabled: z.boolean() }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.switchAutomations(input.enabled))),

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

  approvals: connectedProcedure.query(({ ctx }) => call(ctx.northcx.approvals)),

  accessKeys: connectedProcedure.query(({ ctx }) => call(ctx.northcx.accessKeys)),

  createAccessKey: personProcedure
    .input(
      z.object({
        expiresInDays: z.number().int().min(1).max(3650).optional(),
        name: z.string().trim().min(1).max(80),
        role: z.string().min(1).max(40),
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.createAccessKey(input))),

  removeAccessKey: personProcedure
    .input(z.object({ id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.removeAccessKey(input.id))),

  auditLog: connectedProcedure
    .input(
      z.object({
        action: z.string().max(100).optional(),
        actor: z.string().max(200).optional(),
        before: z.number().int().min(1).optional(),
      }),
    )
    .query(({ ctx, input }) => call(() => ctx.northcx.auditLog(input))),

  auditNames: connectedProcedure.query(({ ctx }) => call(ctx.northcx.auditNames)),

  checkAuditLog: connectedProcedure.query(({ ctx }) => call(ctx.northcx.checkAuditLog)),

  coachingNotes: connectedProcedure
    .input(z.object({ sessionId: id.optional() }))
    .query(({ ctx, input }) => call(() => ctx.northcx.coachingNotes(input.sessionId))),

  connect: northcxProcedure
    .use(requirePerson)
    .input(z.object({ key: z.string().trim().min(1).max(500) }))
    .mutation(async ({ ctx, input }) => {
      const { baseUrl, connector, connectorModel } = ctx;
      if (!baseUrl) throw notConfigured();
      if (!/^[\x21-\x7E]+$/.test(input.key))
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That is not an access key: it has spaces or characters a key cannot have.',
        });

      const me = await call(() => new NorthCXService(baseUrl, input.key).me());
      if (me.openMode)
        throw new TRPCError({
          code: 'PRECONDITION_FAILED',
          message:
            'NorthCX runs without access keys, so it cannot record who decides. Set up access keys there first.',
        });

      const fields = {
        credentials: JSON.stringify({ token: input.key, type: 'bearer' }),
        mcpConnectionType: ConnectorMcpConnectionType.http,
        mcpServerUrl: northcxMcpUrl(baseUrl),
        mcpStdioConfig: null,
        sourceType: ConnectorSourceType.custom,
        status: ConnectorStatus.disconnected,
      };
      if (connector && (await connectorModel.update(connector.id, fields)))
        return { connectorId: connector.id, name: me.name };

      const claim = await connectorModel.createUnlessIdentifierHeld({
        ...fields,
        identifier: CONNECTOR,
        isEnabled: true,
        name: 'NorthCX',
      });
      if ('created' in claim) return { connectorId: claim.created.id, name: me.name };
      // Another tab connected in between.
      if (await connectorModel.update(claim.holder.id, fields))
        return { connectorId: claim.holder.id, name: me.name };
      throw new TRPCError({ code: 'CONFLICT', message: 'The connection changed. Try again.' });
    }),

  conversation: connectedProcedure
    .input(z.object({ sessionId: id }))
    .query(({ ctx, input }) => call(() => ctx.northcx.conversation(input.sessionId))),

  conversations: connectedProcedure
    .input(
      z.object({
        agentId: id.optional(),
        days: z.number().int().min(1).max(365).optional(),
        handedOff: z.boolean().optional(),
        q: z.string().trim().max(200).optional(),
        status: z.string().max(40).optional(),
        tag: z.string().max(40).optional(),
      }),
    )
    .query(({ ctx, input }) => call(() => ctx.northcx.conversations(input))),

  /*
   * Looking a customer up is a mutation although it changes nothing: a query
   * would put the customer in the address of the request, and NorthCX writes
   * an audit entry for each one.
   */
  customer: personProcedure
    .input(customer)
    .mutation(({ ctx, input }) => call(() => ctx.northcx.customer(input))),

  customersEnabled: connectedProcedure.query(({ ctx }) =>
    call(() => ctx.northcx.customersEnabled()),
  ),

  setCustomersEnabled: personProcedure
    .input(z.object({ enabled: z.boolean() }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.setCustomersEnabled(input.enabled))),

  findOrder: personProcedure
    .input(z.object({ orderNumber: z.string().trim().min(3).max(40) }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.findOrder(input.orderNumber))),

  revealCustomer: personProcedure
    .input(z.object({ customer, reason: z.string().trim().min(10).max(300) }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.revealCustomer(input.customer, input.reason)),
    ),

  addCustomerNote: personProcedure
    .input(z.object({ customer, note: z.string().trim().min(5).max(300) }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.addCustomerNote(input.customer, input.note)),
    ),

  deleteCustomerNote: personProcedure
    .input(z.object({ customer, id }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.deleteCustomerNote(input.customer, input.id)),
    ),

  exportCustomer: personProcedure
    .input(z.object({ customer, reason: z.string().trim().min(10).max(300) }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.exportCustomer(input.customer, input.reason)),
    ),

  eraseCustomer: personProcedure
    .input(z.object({ customer, reason: z.string().trim().min(10).max(300) }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.eraseCustomer(input.customer, input.reason)),
    ),

  eraseConversation: personProcedure
    .input(z.object({ id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.eraseConversation(input.id))),

  removeCustomerFact: personProcedure
    .input(z.object({ customer, id, reason: z.string().trim().min(5).max(300) }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.removeCustomerFact(input.customer, input.id, input.reason)),
    ),

  decide: personProcedure
    .input(z.object({ approved: z.boolean(), id, note: z.string().trim().max(1000).optional() }))
    .mutation(({ ctx, input }) => {
      if (!input.approved && !input.note)
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Say why you are rejecting this.' });
      return call(() => ctx.northcx.decide(input.id, input.approved, input.note));
    }),

  settleApproval: personProcedure
    .input(z.object({ happened: z.boolean(), id, note: z.string().trim().min(1).max(1000) }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.settle(input.id, input.happened, input.note)),
    ),

  deleteCoachingNote: personProcedure
    .input(z.object({ id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.deleteCoachingNote(input.id))),

  createTest: personProcedure
    .input(test)
    .mutation(({ ctx, input }) => call(() => ctx.northcx.createTest(input))),

  deleteTest: personProcedure
    .input(z.object({ name: testName }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.deleteTest(input.name))),

  // It writes an audit entry, so it is never repeated like a query.
  draftTest: personProcedure
    .input(z.object({ sessionId: id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.draftTest(input.sessionId))),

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

  handoffs: connectedProcedure.query(({ ctx }) => call(ctx.northcx.handoffs)),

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

  // It costs a call to the AI model, so it is never repeated like a query.
  opinion: personProcedure
    .input(z.object({ sessionId: id }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.opinion(input.sessionId))),

  analytics: connectedProcedure
    .input(z.object({ agentId: id.optional(), days: z.number().int().min(1).max(90) }))
    .query(({ ctx, input }) => call(() => ctx.northcx.analytics(input.days, input.agentId))),

  overview: connectedProcedure.query(({ ctx }) => call(ctx.northcx.overview)),

  qualityResults: connectedProcedure
    .input(z.object({ days: z.number().int().min(1).max(90) }))
    .query(({ ctx, input }) => call(() => ctx.northcx.qualityResults(input.days))),

  readWebsite: personProcedure
    .input(website.extend({ sourceId: id }))
    .mutation(({ ctx, input: { sourceId, ...settings } }) =>
      call(() => ctx.northcx.readWebsite(sourceId, settings)),
    ),

  reply: personProcedure
    .input(z.object({ id, text: z.string().trim().min(1).max(2000) }))
    .mutation(({ ctx, input }) => call(() => ctx.northcx.reply(input.id, input.text))),

  resetScorecard: personProcedure.mutation(({ ctx }) => call(ctx.northcx.resetScorecard)),

  resolve: personProcedure
    .input(z.object({ id, note: z.string().trim().min(1).max(1000), returnToAgent: z.boolean() }))
    .mutation(({ ctx, input }) =>
      call(() => ctx.northcx.resolve(input.id, input.note, input.returnToAgent)),
    ),

  review: personProcedure
    .input(
      z.object({
        failures: z.array(z.string().max(40)).max(9),
        handoff: z.enum(['needed', 'not_applicable', 'unneeded']),
        note: z.string().trim().max(1000),
        sessionId: id,
        verdict: z.enum(['correct', 'wrong']),
      }),
    )
    .mutation(({ ctx, input: { sessionId, ...review } }) =>
      call(() => ctx.northcx.review(sessionId, review)),
    ),

  reviewQueue: connectedProcedure
    .input(
      z.object({
        agentId: id.optional(),
        days: z.number().int().min(1).max(90),
        reviewed: z.boolean(),
      }),
    )
    .query(({ ctx, input }) => call(() => ctx.northcx.reviewQueue(input))),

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

  runTests: personProcedure
    .input(
      z.object({
        agent: id,
        mode: z.enum(['demo', 'live', 'scripted']),
        only: testName.optional(),
        version: version.optional(),
      }),
    )
    .mutation(({ ctx, input }) => call(() => ctx.northcx.runTests(input))),

  test: connectedProcedure
    .input(z.object({ name: testName }))
    .query(({ ctx, input }) => call(() => ctx.northcx.test(input.name))),

  testRun: connectedProcedure
    .input(z.object({ id }))
    .query(({ ctx, input }) => call(() => ctx.northcx.testRun(input.id))),

  testRuns: connectedProcedure.query(({ ctx }) => call(() => ctx.northcx.testRuns())),

  tests: connectedProcedure.query(({ ctx }) => call(ctx.northcx.tests)),

  updateTest: personProcedure
    .input(test)
    .mutation(({ ctx, input }) => call(() => ctx.northcx.updateTest(input))),

  saveScorecard: personProcedure
    .input(scorecard)
    .mutation(({ ctx, input }) => call(() => ctx.northcx.saveScorecard(input))),

  scorecard: connectedProcedure.query(({ ctx }) => call(ctx.northcx.scorecard)),

  searchIndex: connectedProcedure.query(({ ctx }) => call(ctx.northcx.searchIndex)),

  searchKnowledge: connectedProcedure
    .input(z.object({ question: z.string().trim().min(2).max(300), sourceId: id.optional() }))
    .query(({ ctx, input }) =>
      call(() => ctx.northcx.searchKnowledge(input.question, input.sourceId)),
    ),

  tag: personProcedure
    .input(z.object({ on: z.boolean(), sessionId: id, tag: z.string().max(200) }))
    .mutation(({ ctx, input }) => {
      if (!/^[\da-z][\d_a-z-]{0,39}$/.test(input.tag))
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message:
            'A tag has up to 40 letters a to z, digits, hyphens or underscores, and starts with a letter or digit.',
        });
      return call(() => ctx.northcx.tag(input.sessionId, input.tag, input.on));
    }),

  status: northcxProcedure.query(async ({ ctx }): Promise<NorthCXStatus> => {
    if (!ctx.baseUrl) return { configured: false, connected: false, permissions: [] };
    if (!ctx.northcx) return { configured: true, connected: false, permissions: [] };
    try {
      const me = await ctx.northcx.me();
      return { configured: true, connected: true, name: me.name, permissions: me.permissions };
    } catch (error) {
      if (error instanceof NorthCXError && error.status === 401)
        return { configured: true, connected: false, permissions: [] };
      return call(() => Promise.reject(error));
    }
  }),

  websites: connectedProcedure.query(({ ctx }) => call(ctx.northcx.websites)),
});
