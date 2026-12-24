import type { AgentServer, NorthCXWebsites, NorthCXWebsiteSettings } from '@northcx/types';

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
    (await this.request<AgentServer.KnowledgeSourceList>('/v1/knowledge/sources')).sources;

  createKnowledgeSource = (source: { id: string; name: string; staleAfterDays?: number }) =>
    this.request<AgentServer.KnowledgeSource>(
      '/v1/knowledge/sources',
      source satisfies AgentServer.SourceBody,
    );

  /** `null` days: its documents never go out of date. */
  changeKnowledgeSource = ({
    id,
    ...settings
  }: {
    id: string;
    name: string;
    staleAfterDays: number | null;
  }) =>
    this.request<AgentServer.KnowledgeSource>(
      `/v1/knowledge/sources/${encodeURIComponent(id)}`,
      settings satisfies AgentServer.SourceSettingsBody,
      {
        method: 'PUT',
      },
    );

  deleteKnowledgeSource = (id: string) =>
    this.request<AgentServer.KnowledgeSourceDeleted>(
      `/v1/knowledge/sources/${encodeURIComponent(id)}`,
      undefined,
      { method: 'DELETE' },
    );

  documents = async ({ sourceId, stale }: { sourceId?: string; stale?: boolean }) => {
    const query = new URLSearchParams({ limit: String(MAX_DOCUMENTS) });
    if (sourceId) query.set('source', sourceId);
    if (stale) query.set('stale', 'true');
    const { documents } = await this.request<AgentServer.KnowledgeDocumentList>(
      `/v1/knowledge/documents?${query}`,
    );
    return { documents, more: documents.length >= MAX_DOCUMENTS };
  };

  document = (sourceId: string, externalId: string) =>
    this.request<AgentServer.KnowledgeDocumentText>(documentPath(sourceId, externalId));

  /** A person has just been through the text, so it counts as right from now. */
  saveDocument = (
    sourceId: string,
    externalId: string,
    { text, title, url }: { text: string; title: string; url?: string },
  ) =>
    this.request<AgentServer.KnowledgeDocumentSaved>(
      documentPath(sourceId, externalId),
      { sourceUpdatedAt: Date.now() / 1000, text, title, url } satisfies AgentServer.DocumentBody,
      { method: 'PUT' },
    );

  deleteDocument = (sourceId: string, externalId: string) =>
    this.request<AgentServer.Deleted>(documentPath(sourceId, externalId), undefined, {
      method: 'DELETE',
    });

  /** NorthCX names the document after the file, so the same file name replaces the earlier one. */
  importFile = (sourceId: string, filename: string, file: Uint8Array) =>
    this.request<AgentServer.KnowledgeFileImported>(
      `/v1/knowledge/sources/${encodeURIComponent(sourceId)}/import?${new URLSearchParams({ filename })}`,
      file,
      { timeout: IMPORT_TIMEOUT_MS },
    );

  searchKnowledge = async (question: string, sourceId?: string) => {
    const query = new URLSearchParams({ q: question });
    if (sourceId) query.set('source', sourceId);
    return (await this.request<AgentServer.KnowledgePassageList>(`/v1/knowledge/search?${query}`))
      .passages;
  };

  searchIndex = () => this.request<AgentServer.SearchIndex>('/v1/knowledge/index');

  websites = async (): Promise<NorthCXWebsites> => {
    const [{ crawls, enabled }, { schedules }] = await Promise.all([
      this.request<AgentServer.CrawlList>('/v1/knowledge/crawls'),
      this.request<AgentServer.CrawlScheduleList>('/v1/knowledge/schedules'),
    ]);
    return { crawls, enabled, schedules };
  };

  readWebsite = (sourceId: string, settings: NorthCXWebsiteSettings) =>
    this.request<AgentServer.Crawl>(
      `/v1/knowledge/sources/${encodeURIComponent(sourceId)}/crawl`,
      settings satisfies AgentServer.CrawlBody,
    );

  scheduleWebsite = (sourceId: string, settings: NorthCXWebsiteSettings, everyHours: number) =>
    this.request<AgentServer.CrawlSchedule>(
      `/v1/knowledge/sources/${encodeURIComponent(sourceId)}/schedule`,
      { ...settings, everyHours } satisfies AgentServer.ScheduleBody,
    );

  enableSchedule = (id: string, enabled: boolean) =>
    this.request<AgentServer.Enabled>(`/v1/knowledge/schedules/${encodeURIComponent(id)}/enabled`, {
      enabled,
    } satisfies AgentServer.EnabledBody);

  deleteSchedule = (id: string) =>
    this.request<AgentServer.Deleted>(
      `/v1/knowledge/schedules/${encodeURIComponent(id)}`,
      undefined,
      { method: 'DELETE' },
    );
}
