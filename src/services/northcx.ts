import type {
  NorthCXConversationFilter,
  NorthCXCustomerTarget,
  NorthCXWebsiteSettings,
} from '@lobechat/types';

import { lambdaClient } from '@/libs/trpc/client';

class NorthCXClientService {
  agents = () => lambdaClient.northcx.agents.query();
  approvals = () => lambdaClient.northcx.approvals.query();
  conversation = (sessionId: string) => lambdaClient.northcx.conversation.query({ sessionId });
  conversations = (filter: NorthCXConversationFilter) =>
    lambdaClient.northcx.conversations.query(filter);
  decide = (id: string, approved: boolean, note?: string) =>
    lambdaClient.northcx.decide.mutate({ approved, id, note });
  handoffs = () => lambdaClient.northcx.handoffs.query();
  overview = () => lambdaClient.northcx.overview.query();
  reply = (id: string, text: string) => lambdaClient.northcx.reply.mutate({ id, text });
  resolve = (id: string, note: string, returnToAgent: boolean) =>
    lambdaClient.northcx.resolve.mutate({ id, note, returnToAgent });
  tag = (sessionId: string, tag: string, on: boolean) =>
    lambdaClient.northcx.tag.mutate({ on, sessionId, tag });
  status = () => lambdaClient.northcx.status.query();

  addCustomerNote = (customer: NorthCXCustomerTarget, note: string) =>
    lambdaClient.northcx.addCustomerNote.mutate({ customer, note });
  customer = (target: NorthCXCustomerTarget) => lambdaClient.northcx.customer.mutate(target);
  customersEnabled = () => lambdaClient.northcx.customersEnabled.query();
  deleteCustomerNote = (customer: NorthCXCustomerTarget, id: string) =>
    lambdaClient.northcx.deleteCustomerNote.mutate({ customer, id });
  findOrder = (orderNumber: string) => lambdaClient.northcx.findOrder.mutate({ orderNumber });
  removeCustomerFact = (customer: NorthCXCustomerTarget, id: string, reason: string) =>
    lambdaClient.northcx.removeCustomerFact.mutate({ customer, id, reason });
  revealCustomer = (customer: NorthCXCustomerTarget, reason: string) =>
    lambdaClient.northcx.revealCustomer.mutate({ customer, reason });
  setCustomersEnabled = (enabled: boolean) =>
    lambdaClient.northcx.setCustomersEnabled.mutate({ enabled });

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
