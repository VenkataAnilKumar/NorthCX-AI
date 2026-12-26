// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FileSource } from '@/types/files';

import { uploadRouter } from './upload';

const mocks = vi.hoisted(() => {
  const transaction = {};
  return {
    checkHash: vi.fn(),
    create: vi.fn(),
    serverDB: {
      transaction: vi.fn(async (callback: (trx: unknown) => unknown) => callback(transaction)),
    },
    transaction,
  };
});

vi.mock('@/database/core/db-adaptor', () => ({ getServerDB: vi.fn(() => mocks.serverDB) }));
vi.mock('@/business/server/lambda-routers/file', () => ({
  businessFileUploadCheck: vi.fn(),
}));
vi.mock('@/database/models/asyncTask', () => ({ AsyncTaskModel: vi.fn() }));
vi.mock('@/database/models/chunk', () => ({ ChunkModel: vi.fn() }));
vi.mock('@/database/models/document', () => ({ DocumentModel: vi.fn() }));
vi.mock('@/database/models/knowledgeBase', () => ({ KnowledgeBaseModel: vi.fn() }));
vi.mock('@/database/repositories/knowledge', () => ({ KnowledgeRepo: vi.fn() }));
vi.mock('@/server/services/document', () => ({ DocumentService: vi.fn() }));
vi.mock('@/database/models/file', () => ({
  FileModel: vi.fn(function () {
    // The file its upload settled into, under the same content hash.
    const findById = vi.fn().mockResolvedValue({ fileHash: 'image-hash' });
    return { checkHash: mocks.checkHash, create: mocks.create, findById };
  }),
}));
vi.mock('@/server/services/file', () => ({
  FileService: vi.fn(function () {
    return {
      getFileAccessUrl: vi.fn(async ({ id }: { id: string }) => `https://example.com/f/${id}`),
      getFileMetadata: vi.fn().mockResolvedValue({ contentLength: 100 }),
    };
  }),
}));
vi.mock('@/server/services/fileUpload', () => ({
  FileUploadService: vi.fn(function () {
    return {
      // The caller's own upload of the pathname, already settled once.
      findLatest: vi.fn().mockResolvedValue({ fileId: 'settled-file-id', status: 'settled' }),
      hasAnyLiveSession: vi.fn().mockResolvedValue(false),
    };
  }),
}));

const upload = {
  fileType: 'image/png',
  hash: 'image-hash',
  metadata: {},
  name: 'chart.png',
  size: 100,
  url: 'files/2026-10-21/image-hash.png',
};

const operationCaller = (
  capabilities = ['hetero:ingest', 'hetero:finish', 'hetero:intervention:read'],
) =>
  uploadRouter.createCaller({
    heteroOperationCapabilities: capabilities,
    heteroOperationScope: 'op_task_run',
    userId: 'operation-owner',
    workspaceId: 'workspace-1',
  } as any);

describe('uploadRouter.createFile with a run operation token', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkHash.mockResolvedValue({ isExist: false });
    mocks.create.mockResolvedValue({ id: 'tool-image' });
  });

  it.each([
    ['names it', { source: FileSource.ToolResult }],
    // The image uploader of a CLI already on a device sends no source.
    ['names no source', {}],
  ])('files a private tool-result image when the upload %s', async (_label, extra) => {
    await expect(operationCaller().createFile({ ...upload, ...extra })).resolves.toEqual({
      id: 'tool-image',
      url: 'https://example.com/f/tool-image',
    });

    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        knowledgeBaseId: undefined,
        parentId: undefined,
        source: FileSource.ToolResult,
        visibility: 'private',
      }),
      true,
      mocks.transaction,
    );
  });

  it.each([
    ['a document parent', { parentId: 'docs_owner_folder' }],
    ['a knowledge base', { knowledgeBaseId: 'kb_owner' }],
    ['public visibility', { visibility: 'public' as const }],
    ['a library source', { source: FileSource.PageEditor }],
    ['a source of the removed deliveries', { source: FileSource.Acceptance }],
    ['an unknown source', { source: 'not-a-source' }],
  ])('refuses %s', async (_label, extra) => {
    await expect(operationCaller().createFile({ ...upload, ...extra })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('refuses a token that may not add to its run', async () => {
    await expect(operationCaller(['hetero:finish']).createFile(upload)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('leaves a user session free to file into its library', async () => {
    await uploadRouter
      .createCaller({ userId: 'operation-owner', workspaceId: 'workspace-1' } as any)
      .createFile({ ...upload, source: FileSource.PageEditor, visibility: 'public' });

    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ source: FileSource.PageEditor, visibility: 'public' }),
      true,
      mocks.transaction,
    );
  });
});
