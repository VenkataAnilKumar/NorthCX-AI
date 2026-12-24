import type {
  NorthCXCrawl,
  NorthCXCrawlSchedule,
  NorthCXKnowledgeDocument,
  NorthCXKnowledgeDocumentText,
  NorthCXKnowledgeSource,
  NorthCXPassage,
  NorthCXSaveStatus,
  NorthCXSearchIndex,
  NorthCXWebsites,
  NorthCXWebsiteSettings,
} from '@northcx/types';

import { NorthCXClient } from '@/server/northcx/shared/client';

/** NorthCX gives itself 25 seconds to read a PDF, after the upload. */
const IMPORT_TIMEOUT_MS = 60_000;

/** The most documents NorthCX lists at once. */
const MAX_DOCUMENTS = 1000;

const documentPath = (sourceId: string, externalId: string) =>
  `/v1/knowledge/sources/${encodeURIComponent(sourceId)}/documents/${encodeURIComponent(externalId)}`;

/** What the agent server offers the knowledge tab. */
export class KnowledgeApi extends NorthCXClient {
  knowledgeSources = async () =>
    (await this.request<{ sources: NorthCXKnowledgeSource[] }>('/v1/knowledge/sources')).sources;

  createKnowledgeSource = (source: { id: string; name: string; staleAfterDays?: number }) =>
    this.request<{ id: string }>('/v1/knowledge/sources', source);

  /** `null` days: its documents never go out of date. */
  changeKnowledgeSource = ({
    id,
    ...settings
  }: {
    id: string;
    name: string;
    staleAfterDays: number | null;
  }) =>
    this.request<{ id: string }>(`/v1/knowledge/sources/${encodeURIComponent(id)}`, settings, {
      method: 'PUT',
    });

  deleteKnowledgeSource = (id: string) =>
    this.request<{ documents: number }>(
      `/v1/knowledge/sources/${encodeURIComponent(id)}`,
      undefined,
      { method: 'DELETE' },
    );

  documents = async ({ sourceId, stale }: { sourceId?: string; stale?: boolean }) => {
    const query = new URLSearchParams({ limit: String(MAX_DOCUMENTS) });
    if (sourceId) query.set('source', sourceId);
    if (stale) query.set('stale', 'true');
    const { documents } = await this.request<{ documents: NorthCXKnowledgeDocument[] }>(
      `/v1/knowledge/documents?${query}`,
    );
    return { documents, more: documents.length >= MAX_DOCUMENTS };
  };

  document = (sourceId: string, externalId: string) =>
    this.request<NorthCXKnowledgeDocumentText>(documentPath(sourceId, externalId));

  /** A person has just been through the text, so it counts as right from now. */
  saveDocument = (
    sourceId: string,
    externalId: string,
    { text, title, url }: { text: string; title: string; url?: string },
  ) =>
    this.request<{ status: NorthCXSaveStatus }>(
      documentPath(sourceId, externalId),
      { sourceUpdatedAt: Date.now() / 1000, text, title, url },
      { method: 'PUT' },
    );

  deleteDocument = (sourceId: string, externalId: string) =>
    this.request<{ deleted: boolean }>(documentPath(sourceId, externalId), undefined, {
      method: 'DELETE',
    });

  /** NorthCX names the document after the file, so the same file name replaces the earlier one. */
  importFile = (sourceId: string, filename: string, file: Uint8Array) =>
    this.request<{ status: NorthCXSaveStatus }>(
      `/v1/knowledge/sources/${encodeURIComponent(sourceId)}/import?${new URLSearchParams({ filename })}`,
      file,
      { timeout: IMPORT_TIMEOUT_MS },
    );

  searchKnowledge = async (question: string, sourceId?: string) => {
    const query = new URLSearchParams({ q: question });
    if (sourceId) query.set('source', sourceId);
    return (await this.request<{ passages: NorthCXPassage[] }>(`/v1/knowledge/search?${query}`))
      .passages;
  };

  searchIndex = () => this.request<NorthCXSearchIndex>('/v1/knowledge/index');

  websites = async (): Promise<NorthCXWebsites> => {
    const [{ crawls, enabled }, { schedules }] = await Promise.all([
      this.request<{ crawls: NorthCXCrawl[]; enabled: boolean }>('/v1/knowledge/crawls'),
      this.request<{ schedules: NorthCXCrawlSchedule[] }>('/v1/knowledge/schedules'),
    ]);
    return { crawls, enabled, schedules };
  };

  readWebsite = (sourceId: string, settings: NorthCXWebsiteSettings) =>
    this.request<NorthCXCrawl>(
      `/v1/knowledge/sources/${encodeURIComponent(sourceId)}/crawl`,
      settings,
    );

  scheduleWebsite = (sourceId: string, settings: NorthCXWebsiteSettings, everyHours: number) =>
    this.request<NorthCXCrawlSchedule>(
      `/v1/knowledge/sources/${encodeURIComponent(sourceId)}/schedule`,
      { ...settings, everyHours },
    );

  enableSchedule = (id: string, enabled: boolean) =>
    this.request<{ enabled: boolean }>(
      `/v1/knowledge/schedules/${encodeURIComponent(id)}/enabled`,
      { enabled },
    );

  deleteSchedule = (id: string) =>
    this.request<{ deleted: boolean }>(
      `/v1/knowledge/schedules/${encodeURIComponent(id)}`,
      undefined,
      { method: 'DELETE' },
    );
}
