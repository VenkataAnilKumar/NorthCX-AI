import { useClientDataSWR } from '@/northcx/shared/client';

import { api } from './api';
import { isReading } from './utils';

export const useKnowledgeSources = () =>
  useClientDataSWR(['northcx', 'knowledgeSources'], api.knowledgeSources);

/** Documents arrive while a website is being read, so the list then refreshes more often. */
export const useDocuments = (filter: { sourceId?: string; stale?: boolean }, reading: boolean) =>
  useClientDataSWR(['northcx', 'documents', filter], () => api.documents(filter), {
    keepPreviousData: true,
    refreshInterval: reading ? 3000 : 30_000,
  });

export const useDocument = (sourceId: string, externalId: string) =>
  useClientDataSWR(['northcx', 'document', sourceId, externalId], () =>
    api.document(sourceId, externalId),
  );

export const useWebsites = () =>
  useClientDataSWR(['northcx', 'websites'], api.websites, {
    refreshInterval: (data) => (data?.crawls.some(isReading) ? 3000 : 30_000),
  });

export const useKnowledgeSearch = (question: string, sourceId?: string) =>
  useClientDataSWR(question ? ['northcx', 'knowledgeSearch', question, sourceId] : null, () =>
    api.searchKnowledge(question, sourceId),
  );

export const useSearchIndex = () => useClientDataSWR(['northcx', 'searchIndex'], api.searchIndex);
