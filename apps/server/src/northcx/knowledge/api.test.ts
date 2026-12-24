// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import {
  answer,
  fetchMock,
  KEY,
  mockAgentServer,
  sent,
  SERVER,
} from '@/server/northcx/shared/testing';

import { KnowledgeApi } from './api';

const service = new KnowledgeApi(SERVER, KEY);

mockAgentServer();

describe('KnowledgeApi', () => {
  it('lists documents with only the filters given, and says when there may be more', async () => {
    answer({ documents: [{ id: 'd1' }] });
    await expect(service.documents({ sourceId: 'help centre', stale: true })).resolves.toEqual({
      documents: [{ id: 'd1' }],
      more: false,
    });
    expect(sent().url).toBe(
      'http://northcx.test:8010/v1/knowledge/documents?limit=1000&source=help+centre&stale=true',
    );

    answer({ documents: Array.from({ length: 1000 }, (_, i) => ({ id: `d${i}` })) });
    await expect(service.documents({})).resolves.toMatchObject({ more: true });
    expect(sent(1).url).toBe('http://northcx.test:8010/v1/knowledge/documents?limit=1000');
  });

  it('keeps the slashes of a document id inside its path segment', async () => {
    answer({});

    await service.document('help', 'web:help.test/a/b');

    expect(sent().url).toBe(
      'http://northcx.test:8010/v1/knowledge/sources/help/documents/web%3Ahelp.test%2Fa%2Fb',
    );
  });

  it('says "no limit" when a source is changed, so NorthCX does not keep the old one', async () => {
    answer({ id: 'help' });

    await service.changeKnowledgeSource({ id: 'help', name: 'Help centre', staleAfterDays: null });

    const { init, url } = sent();
    expect(url).toBe('http://northcx.test:8010/v1/knowledge/sources/help');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).toEqual({ name: 'Help centre', staleAfterDays: null });
  });

  it('saves a document as reviewed now', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
    answer({ status: 'updated' });

    await service.saveDocument('help', 'refunds', { text: 'Five days', title: 'Refunds' });

    const { init } = sent();
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body as string)).toEqual({
      sourceUpdatedAt: 1_800_000_000,
      text: 'Five days',
      title: 'Refunds',
    });
  });

  it('sends a file as its own bytes, with its name in the address', async () => {
    answer({ status: 'created' });
    const file = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0xff, 0]);

    await service.importFile('help', 'Refunds & returns.pdf', file);

    const { init, url } = sent();
    expect(url).toBe(
      'http://northcx.test:8010/v1/knowledge/sources/help/import?filename=Refunds+%26+returns.pdf',
    );
    expect(init).toMatchObject({ body: file, method: 'POST' });
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/octet-stream' });
  });

  it('brings website readings and their repeats together', async () => {
    fetchMock.mockImplementation(async (url) =>
      Response.json(
        String(url).endsWith('/crawls')
          ? { crawls: [{ jobId: 'c1' }], enabled: true }
          : { enabled: true, schedules: [{ id: 's1' }] },
      ),
    );

    await expect(service.websites()).resolves.toEqual({
      crawls: [{ jobId: 'c1' }],
      enabled: true,
      schedules: [{ id: 's1' }],
    });
  });
});
