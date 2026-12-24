import type { NorthCXWebsiteSettings } from '@northcx/types';

import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  changeKnowledgeSource: (source: { id: string; name: string; staleAfterDays: number | null }) =>
    lambdaClient.northcx.changeKnowledgeSource.mutate(source),
  createKnowledgeSource: (source: { id: string; name: string; staleAfterDays?: number }) =>
    lambdaClient.northcx.createKnowledgeSource.mutate(source),
  deleteDocument: (sourceId: string, externalId: string) =>
    lambdaClient.northcx.deleteDocument.mutate({ externalId, sourceId }),
  deleteKnowledgeSource: (id: string) => lambdaClient.northcx.deleteKnowledgeSource.mutate({ id }),
  deleteSchedule: (id: string) => lambdaClient.northcx.deleteSchedule.mutate({ id }),
  document: (sourceId: string, externalId: string) =>
    lambdaClient.northcx.document.query({ externalId, sourceId }),
  documents: (filter: { sourceId?: string; stale?: boolean }) =>
    lambdaClient.northcx.documents.query(filter),
  enableSchedule: (id: string, enabled: boolean) =>
    lambdaClient.northcx.enableSchedule.mutate({ enabled, id }),
  importFile: (sourceId: string, filename: string, base64: string) =>
    lambdaClient.northcx.importFile.mutate({ base64, filename, sourceId }),
  knowledgeSources: () => lambdaClient.northcx.knowledgeSources.query(),
  readWebsite: (sourceId: string, settings: NorthCXWebsiteSettings) =>
    lambdaClient.northcx.readWebsite.mutate({ ...settings, sourceId }),
  saveDocument: (
    sourceId: string,
    externalId: string,
    content: { text: string; title: string; url?: string },
  ) => lambdaClient.northcx.saveDocument.mutate({ ...content, externalId, sourceId }),
  scheduleWebsite: (sourceId: string, settings: NorthCXWebsiteSettings, everyHours: number) =>
    lambdaClient.northcx.scheduleWebsite.mutate({ ...settings, everyHours, sourceId }),
  searchIndex: () => lambdaClient.northcx.searchIndex.query(),
  searchKnowledge: (question: string, sourceId?: string) =>
    lambdaClient.northcx.searchKnowledge.query({ question, sourceId }),
  websites: () => lambdaClient.northcx.websites.query(),
};
