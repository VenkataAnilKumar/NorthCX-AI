import type {
  NorthCXAccessKeyInput,
  NorthCXAgentSpec,
  NorthCXAuditFilter,
  NorthCXAutomationAction,
  NorthCXAutomationDefinition,
  NorthCXConversationFilter,
  NorthCXCustomerTarget,
  NorthCXReleaseDecision,
  NorthCXReviewInput,
  NorthCXScorecardInput,
  NorthCXTestDefinition,
  NorthCXTestRequest,
  NorthCXTryTurn,
  NorthCXWebsiteSettings,
} from '@northcx/types';

import { lambdaClient } from '@/libs/trpc/client';

class NorthCXClientService {
  agents = () => lambdaClient.northcx.agents.query();
  approvals = () => lambdaClient.northcx.approvals.query();
  conversation = (sessionId: string) => lambdaClient.northcx.conversation.query({ sessionId });
  conversations = (filter: NorthCXConversationFilter) =>
    lambdaClient.northcx.conversations.query(filter);
  decide = (id: string, approved: boolean, note?: string) =>
    lambdaClient.northcx.decide.mutate({ approved, id, note });
  settle = (id: string, happened: boolean, note: string) =>
    lambdaClient.northcx.settleApproval.mutate({ happened, id, note });
  handoffs = () => lambdaClient.northcx.handoffs.query();
  analytics = (days: number, agentId?: string) =>
    lambdaClient.northcx.analytics.query({ agentId, days });
  overview = () => lambdaClient.northcx.overview.query();
  reply = (id: string, text: string) => lambdaClient.northcx.reply.mutate({ id, text });
  resolve = (id: string, note: string, returnToAgent: boolean) =>
    lambdaClient.northcx.resolve.mutate({ id, note, returnToAgent });
  tag = (sessionId: string, tag: string, on: boolean) =>
    lambdaClient.northcx.tag.mutate({ on, sessionId, tag });
  status = () => lambdaClient.northcx.status.query();

  accessKeys = () => lambdaClient.northcx.accessKeys.query();
  createAccessKey = (input: NorthCXAccessKeyInput) =>
    lambdaClient.northcx.createAccessKey.mutate(input);
  removeAccessKey = (id: string) => lambdaClient.northcx.removeAccessKey.mutate({ id });

  auditLog = (filter: NorthCXAuditFilter & { before?: number }) =>
    lambdaClient.northcx.auditLog.query(filter);
  auditNames = () => lambdaClient.northcx.auditNames.query();
  checkAuditLog = () => lambdaClient.northcx.checkAuditLog.query();

  addCustomerNote = (customer: NorthCXCustomerTarget, note: string) =>
    lambdaClient.northcx.addCustomerNote.mutate({ customer, note });
  customer = (target: NorthCXCustomerTarget) => lambdaClient.northcx.customer.mutate(target);
  customersEnabled = () => lambdaClient.northcx.customersEnabled.query();
  deleteCustomerNote = (customer: NorthCXCustomerTarget, id: string) =>
    lambdaClient.northcx.deleteCustomerNote.mutate({ customer, id });
  eraseConversation = (id: string) => lambdaClient.northcx.eraseConversation.mutate({ id });
  eraseCustomer = (customer: NorthCXCustomerTarget, reason: string) =>
    lambdaClient.northcx.eraseCustomer.mutate({ customer, reason });
  exportCustomer = (customer: NorthCXCustomerTarget, reason: string) =>
    lambdaClient.northcx.exportCustomer.mutate({ customer, reason });
  findOrder = (orderNumber: string) => lambdaClient.northcx.findOrder.mutate({ orderNumber });
  removeCustomerFact = (customer: NorthCXCustomerTarget, id: string, reason: string) =>
    lambdaClient.northcx.removeCustomerFact.mutate({ customer, id, reason });
  revealCustomer = (customer: NorthCXCustomerTarget, reason: string) =>
    lambdaClient.northcx.revealCustomer.mutate({ customer, reason });
  setCustomersEnabled = (enabled: boolean) =>
    lambdaClient.northcx.setCustomersEnabled.mutate({ enabled });

  addCoachingNote = (note: { about: string; note: string; sessionId: string }) =>
    lambdaClient.northcx.addCoachingNote.mutate(note);
  coachingNotes = (sessionId?: string) => lambdaClient.northcx.coachingNotes.query({ sessionId });
  deleteCoachingNote = (id: string) => lambdaClient.northcx.deleteCoachingNote.mutate({ id });
  opinion = (sessionId: string) => lambdaClient.northcx.opinion.mutate({ sessionId });
  qualityResults = (days: number) => lambdaClient.northcx.qualityResults.query({ days });
  resetScorecard = () => lambdaClient.northcx.resetScorecard.mutate();
  review = (sessionId: string, review: NorthCXReviewInput) =>
    lambdaClient.northcx.review.mutate({ ...review, sessionId });
  reviewQueue = (filter: { agentId?: string; days: number; reviewed: boolean }) =>
    lambdaClient.northcx.reviewQueue.query(filter);
  saveScorecard = (scorecard: NorthCXScorecardInput) =>
    lambdaClient.northcx.saveScorecard.mutate(scorecard);
  scorecard = () => lambdaClient.northcx.scorecard.query();

  answerAutomationRun = (id: string, approve: boolean, note?: string) =>
    lambdaClient.northcx.answerAutomationRun.mutate({ approve, id, note });
  automation = (id: string) => lambdaClient.northcx.automation.query({ id });
  automationCatalog = () => lambdaClient.northcx.automationCatalog.query();
  automationRun = (id: string) => lambdaClient.northcx.automationRun.query({ id });
  automationRuns = (id: string) => lambdaClient.northcx.automationRuns.query({ id });
  automations = () => lambdaClient.northcx.automations.query();
  changeAutomation = (id: string, action: NorthCXAutomationAction, note?: string) =>
    lambdaClient.northcx.changeAutomation.mutate({ action, id, note });
  runAutomation = (id: string) => lambdaClient.northcx.runAutomation.mutate({ id });
  saveAutomation = (definition: NorthCXAutomationDefinition, isNew: boolean) =>
    lambdaClient.northcx.saveAutomation.mutate({
      // The server refuses a webhook, which these screens never make.
      definition: definition as Parameters<
        typeof lambdaClient.northcx.saveAutomation.mutate
      >[0]['definition'],
      isNew,
    });
  switchAutomations = (enabled: boolean) =>
    lambdaClient.northcx.switchAutomations.mutate({ enabled });

  actions = () => lambdaClient.northcx.actions.query();
  agentVersion = (id: string, version: number) =>
    lambdaClient.northcx.agentVersion.query({ id, version });
  agentVersions = (id: string) => lambdaClient.northcx.agentVersions.query({ id });
  liveAgent = (id: string) => lambdaClient.northcx.liveAgent.query({ id });
  decideRelease = (id: string, decision: NorthCXReleaseDecision, note?: string) =>
    lambdaClient.northcx.decideRelease.mutate({ decision, id, note });
  releaseRequests = (agent?: string) => lambdaClient.northcx.releaseRequests.query({ agent });
  releaseAgent = (id: string, version: number, environment: 'production' | 'staging') =>
    lambdaClient.northcx.releaseAgent.mutate({ environment, id, version });
  releaseChecklist = (id: string, version: number) =>
    lambdaClient.northcx.releaseChecklist.query({ id, version });
  rollBackAgent = (id: string, toVersion?: number) =>
    lambdaClient.northcx.rollBackAgent.mutate({ id, toVersion });
  saveAgent = (spec: NorthCXAgentSpec, note?: string) =>
    lambdaClient.northcx.saveAgent.mutate({ note, spec });
  tryAgent = (spec: NorthCXAgentSpec, history: NorthCXTryTurn[], message: string) =>
    lambdaClient.northcx.tryAgent.mutate({ history, message, spec });

  createTest = (test: NorthCXTestDefinition) => lambdaClient.northcx.createTest.mutate(test);
  deleteTest = (name: string) => lambdaClient.northcx.deleteTest.mutate({ name });
  draftTest = (sessionId: string) => lambdaClient.northcx.draftTest.mutate({ sessionId });
  runTests = (request: NorthCXTestRequest) => lambdaClient.northcx.runTests.mutate(request);
  test = (name: string) => lambdaClient.northcx.test.query({ name });
  testRun = (id: string) => lambdaClient.northcx.testRun.query({ id });
  testRuns = () => lambdaClient.northcx.testRuns.query();
  tests = () => lambdaClient.northcx.tests.query();
  updateTest = (test: NorthCXTestDefinition) => lambdaClient.northcx.updateTest.mutate(test);

  changeKnowledgeSource = (source: { id: string; name: string; staleAfterDays: number | null }) =>
    lambdaClient.northcx.changeKnowledgeSource.mutate(source);
  createKnowledgeSource = (source: { id: string; name: string; staleAfterDays?: number }) =>
    lambdaClient.northcx.createKnowledgeSource.mutate(source);
  deleteDocument = (sourceId: string, externalId: string) =>
    lambdaClient.northcx.deleteDocument.mutate({ externalId, sourceId });
  deleteKnowledgeSource = (id: string) => lambdaClient.northcx.deleteKnowledgeSource.mutate({ id });
  deleteSchedule = (id: string) => lambdaClient.northcx.deleteSchedule.mutate({ id });
  document = (sourceId: string, externalId: string) =>
    lambdaClient.northcx.document.query({ externalId, sourceId });
  documents = (filter: { sourceId?: string; stale?: boolean }) =>
    lambdaClient.northcx.documents.query(filter);
  enableSchedule = (id: string, enabled: boolean) =>
    lambdaClient.northcx.enableSchedule.mutate({ enabled, id });
  importFile = (sourceId: string, filename: string, base64: string) =>
    lambdaClient.northcx.importFile.mutate({ base64, filename, sourceId });
  knowledgeSources = () => lambdaClient.northcx.knowledgeSources.query();
  readWebsite = (sourceId: string, settings: NorthCXWebsiteSettings) =>
    lambdaClient.northcx.readWebsite.mutate({ ...settings, sourceId });
  saveDocument = (
    sourceId: string,
    externalId: string,
    content: { text: string; title: string; url?: string },
  ) => lambdaClient.northcx.saveDocument.mutate({ ...content, externalId, sourceId });
  scheduleWebsite = (sourceId: string, settings: NorthCXWebsiteSettings, everyHours: number) =>
    lambdaClient.northcx.scheduleWebsite.mutate({ ...settings, everyHours, sourceId });
  searchIndex = () => lambdaClient.northcx.searchIndex.query();
  searchKnowledge = (question: string, sourceId?: string) =>
    lambdaClient.northcx.searchKnowledge.query({ question, sourceId });
  websites = () => lambdaClient.northcx.websites.query();

  connect = (key: string) => lambdaClient.northcx.connect.mutate({ key });

  /** Lets the assistant use the same connection as tools. */
  syncTools = (connectorId: string) => lambdaClient.connector.syncTools.mutate({ id: connectorId });
}

export const northcxService = new NorthCXClientService();
