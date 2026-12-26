// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MessageModel } from '@/database/models/message';
import { TaskSearchRepo } from '@/database/repositories/taskSearch';
import { createFtsSearchRepo } from '@/server/services/ftsSearch';

import { searchRouter } from '../search';

vi.mock('@/database/core/db-adaptor', () => ({
  getServerDB: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/server/services/ftsSearch', () => ({ createFtsSearchRepo: vi.fn() }));

vi.mock('@/database/repositories/taskSearch', () => ({ TaskSearchRepo: vi.fn() }));

vi.mock('@/database/models/message', () => ({
  MESSAGE_KEYWORD_SEARCH_MAX_LIMIT: 100,
  MessageModel: vi.fn(),
}));

describe('searchRouter', () => {
  const search = vi.fn();
  const searchTasks = vi.fn();
  const searchByKeyword = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    search.mockResolvedValue([]);
    searchTasks.mockResolvedValue([]);
    searchByKeyword.mockResolvedValue({ hasMore: false, items: [] });
    vi.mocked(MessageModel).mockImplementation(function () {
      return { searchByKeyword } as unknown as MessageModel;
    });
    vi.mocked(TaskSearchRepo).mockImplementation(function () {
      return { search: searchTasks } as unknown as TaskSearchRepo;
    });
    vi.mocked(createFtsSearchRepo).mockResolvedValue({ search } as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('searches the full-text index for a typed search', async () => {
    const caller = searchRouter.createCaller({ userId: 'test-user' } as any);

    const result = await caller.query({ query: 'local message', type: 'message' });

    expect(result).toEqual([]);
    expect(search).toHaveBeenCalledWith({
      excludeKnowledgeBaseIds: [],
      query: 'local message',
      type: 'message',
    });
    expect(createFtsSearchRepo).toHaveBeenCalledWith(
      expect.objectContaining({
        usage: 'unified_search',
        userId: 'test-user',
        workspaceId: undefined,
      }),
    );
    expect(searchTasks).not.toHaveBeenCalled();
  });

  it('looks up only tasks for a task-typed search', async () => {
    const taskResult = { id: 'task_1', identifier: 'T-827', title: 'CMDK', type: 'task' };
    searchTasks.mockResolvedValue([taskResult]);
    const caller = searchRouter.createCaller({
      userId: 'test-user',
      workspaceId: 'ws_1',
    } as any);

    const result = await caller.query({ limitPerType: 50, query: 'T-827', type: 'task' });

    expect(result).toEqual([taskResult]);
    // Scoped to the caller and active workspace, like TaskModel reads.
    expect(vi.mocked(TaskSearchRepo).mock.calls[0].slice(1)).toEqual(['test-user', 'ws_1']);
    expect(searchTasks).toHaveBeenCalledWith({ limit: 50, query: 'T-827' });
    expect(createFtsSearchRepo).not.toHaveBeenCalled();
  });

  it('merges task matches into the untyped command-menu search', async () => {
    const localResult = { id: 'local-agent', title: 'Local Agent', type: 'agent' };
    const taskResult = { id: 'task_1', identifier: 'T-827', title: 'CMDK', type: 'task' };
    search.mockResolvedValue([localResult]);
    searchTasks.mockResolvedValue([taskResult]);
    const caller = searchRouter.createCaller({ userId: 'test-user' } as any);

    const result = await caller.query({ query: 'T-827' });

    expect(result).toEqual([localResult, taskResult]);
    expect(searchTasks).toHaveBeenCalledWith({ limit: 5, query: 'T-827' });
  });

  describe('recall', () => {
    it('combines message, topic and page hits in the window', async () => {
      const startDate = new Date('2026-10-12T00:00:00.000Z');
      const endDate = new Date('2026-10-18T23:59:59.000Z');
      searchByKeyword.mockResolvedValue({
        hasMore: false,
        items: [
          {
            createdAt: new Date('2026-10-15T00:00:00.000Z'),
            id: 'msg_1',
            role: 'user',
            snippet: 'STAMP mode',
            topicId: 'tpc_1',
            topicTitle: 'Weekly',
          },
        ],
      });
      search.mockImplementation(async ({ type }: { type: string }) =>
        type === 'page'
          ? [
              {
                id: 'docs_in',
                title: 'STAMP notes',
                type: 'page',
                updatedAt: new Date('2026-10-16T00:00:00.000Z'),
              },
            ]
          : [],
      );
      const caller = searchRouter.createCaller({ userId: 'test-user' } as any);

      const result = await caller.recall({ endDate, exact: true, query: 'STAMP', startDate });

      expect(searchByKeyword).toHaveBeenCalledWith(
        expect.objectContaining({ endDate, exact: true, keyword: 'STAMP', startDate }),
      );
      expect(result.messages.items.map(({ id }) => id)).toEqual(['msg_1']);
      expect(result.topics).toMatchObject([{ hitCount: 1, id: 'tpc_1', title: 'Weekly' }]);
      expect(result.pages.map(({ id }) => id)).toEqual(['docs_in']);
      // The window reaches the repository, which applies it during retrieval.
      expect(search).toHaveBeenCalledWith(
        expect.objectContaining({
          excludeKnowledgeBaseIds: expect.any(Array),
          timeRange: { end: endDate, field: 'updatedAt', start: startDate },
          type: 'page',
        }),
      );
    });
  });
});
