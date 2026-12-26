// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

// serverDatabase middleware calls getServerDB(); stub it (the model mock
// ignores the db handle anyway). Real-database behaviour is covered in
// sandboxStorage.drive.test.ts.
const { mockServerDB } = vi.hoisted(() => ({
  mockServerDB: { transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({}) },
}));

vi.mock('@/database/core/db-adaptor', () => ({
  getServerDB: vi.fn(function () {
    return mockServerDB;
  }),
}));

const mockInstanceFindById = vi.fn();
const mockListStorageDirectories = vi.fn();

/**
 * Every stored instance names the drive it is on. The fixtures below mostly
 * leave it out, so a row that does not say is on the caller's public drive —
 * the one `ctx` below resolves to.
 */
const onPublicDrive = <T>(row: T) =>
  row && typeof row === 'object' ? { providerScope: 'ws-org-ws-1', ...row } : row;

vi.mock('@/database/models/environmentInstance', () => ({
  EnvironmentInstanceModel: vi.fn(function () {
    return {
      findById: async (...args: unknown[]) => onPublicDrive(await mockInstanceFindById(...args)),
      listStorageDirectories: mockListStorageDirectories,
    };
  }),
}));

const mockTopicModel = vi.hoisted(() => vi.fn());

vi.mock('@/database/models/topic', () => ({
  TopicModel: mockTopicModel,
}));

const mockWriteFile = vi.fn();
const mockListFiles = vi.fn();
const mockReadFile = vi.fn();
const mockGetWorkspace = vi.fn();
const mockRefreshUsage = vi.fn();
const mockRenameFile = vi.fn();
const mockCreateDirectory = vi.fn();

vi.mock('@/server/services/market', () => ({
  MarketService: vi.fn(function () {
    return {
      getSandboxStorageClient: () => ({
        createDirectory: mockCreateDirectory,
        getStorage: mockGetWorkspace,
        listFiles: mockListFiles,
        readFile: mockReadFile,
        refreshUsage: mockRefreshUsage,
        renameFile: mockRenameFile,
        writeFile: mockWriteFile,
      }),
    };
  }),
}));

const mockResolveClaim = vi.fn();
const mockResolveSessionConfig = vi.fn();

vi.mock('@/server/services/sandbox', async () => ({
  ...(await vi.importActual<object>('@/server/services/sandbox/binding')),
  ...(await vi.importActual<object>('@/server/services/sandbox/driveAccess')),
  ...(await vi.importActual<object>('@/server/services/sandbox/driveUsage')),
  ...(await vi.importActual<object>('@/server/services/sandbox/errors')),
  forgetDriveFolders: vi.fn(),
  resolveSandboxSessionConfig: mockResolveSessionConfig,
  resolveSandboxStorageClaim: mockResolveClaim,
}));

const { sandboxStorageRouter } = await import('../sandboxStorage');
const { SandboxStorageFilesError } = await import('@/server/services/sandbox/storageFiles');

describe('sandboxStorageRouter', () => {
  const ctx: any = { serverDB: mockServerDB, userId: 'user-1', workspaceId: 'ws-1' };

  beforeEach(() => {
    vi.clearAllMocks();
    mockResolveClaim.mockResolvedValue({ key: 'ws-org-1', quotaBytes: 1024 });
    // Nothing on the drive yet, unless a case says otherwise.
    mockListFiles.mockRejectedValue(new SandboxStorageFilesError('not found', 404));
    mockListStorageDirectories.mockResolvedValue([]);
  });

  describe('writeFile', () => {
    const instanceId = '9b2c7e1a-4d3f-4a8b-9c1d-2e3f4a5b6c7d';

    // An instance's directory is the saved copy of its sandbox's work tree and
    // is written by the sandbox alone: a write from here would be
    // overwritten by the next save, or leave the directory disagreeing with
    // the record the next restore reads it by. Refused on the server, not only
    // hidden in the browser — and before the lookup, even for the owner.
    it.each([
      ['writeFile', { content: '# notes', path: 'work/notes.md' }],
      ['createDirectory', { path: 'work/reports' }],
      ['removeFile', { path: 'work/notes.md' }],
    ] as const)('refuses %s into an instance, even for its owner', async (route, input) => {
      await expect(
        (sandboxStorageRouter.createCaller(ctx) as any)[route]({ ...input, instanceId }),
      ).rejects.toMatchObject({ code: 'FORBIDDEN', message: 'INSTANCE_READ_ONLY' });

      expect(mockInstanceFindById).not.toHaveBeenCalled();
      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    it('refuses a path that climbs out of the workspace', async () => {
      await expect(
        sandboxStorageRouter
          .createCaller(ctx)
          .writeFile({ content: 'x', instanceId, path: '../../etc/passwd' }),
      ).rejects.toThrow();

      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    it('counts the size ceiling in UTF-8 bytes, not UTF-16 units', async () => {
      // A megabyte of CJK is ~3 MiB on the wire. Measured as string length it
      // would pass the guard it is supposed to fail.
      await expect(
        sandboxStorageRouter.createCaller(ctx).writeFile({
          content: '\u4E2D'.repeat(400_000),
          instanceId,
          path: 'work/cjk.txt',
        }),
      ).rejects.toThrow();

      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    it('refuses a body past the size ceiling before it reaches the plane', async () => {
      await expect(
        sandboxStorageRouter.createCaller(ctx).writeFile({
          content: 'x'.repeat(1024 * 1024 + 1),
          instanceId,
          path: 'work/big.txt',
        }),
      ).rejects.toThrow();

      expect(mockWriteFile).not.toHaveBeenCalled();
    });
  });

  // The drive is in reach without an instance — a shared drive's root and its
  // ordinary folders belong to every member — but environment directories are
  // carved out of it: a colleague's private one is hidden, and every one is
  // read-only from outside.
  describe('file routes', () => {
    const instanceId = '9b2c7e1a-4d3f-4a8b-9c1d-2e3f4a5b6c7d';

    it('writes an ordinary folder on a shared drive with no instance named', async () => {
      mockWriteFile.mockResolvedValue({ path: 'projA/a.txt' });

      await sandboxStorageRouter.createCaller(ctx).writeFile({ content: 'x', path: 'projA/a.txt' });

      expect(mockWriteFile).toHaveBeenCalledWith({ content: 'x', path: 'projA/a.txt' });
      expect(mockListStorageDirectories).toHaveBeenCalledWith(
        expect.objectContaining({ provider: 'market', providerScope: 'ws-org-1' }),
      );
    });

    it('writes into a folder an environment initialized like any other', async () => {
      mockListStorageDirectories.mockResolvedValue([
        { id: instanceId, visible: true, workingDirectory: 'atlas' },
      ]);
      mockWriteFile.mockResolvedValue({ path: 'atlas/a.txt' });

      await expect(
        sandboxStorageRouter.createCaller(ctx).writeFile({ content: 'x', path: 'atlas/a.txt' }),
      ).resolves.toMatchObject({ path: 'atlas/a.txt' });
      expect(mockWriteFile).toHaveBeenCalled();
    });

    it('renames an ordinary folder without overwriting', async () => {
      mockRenameFile.mockResolvedValue({ path: 'projB' });

      await expect(
        sandboxStorageRouter.createCaller(ctx).renameFile({ newPath: 'projB', path: 'projA' }),
      ).resolves.toEqual({ path: 'projB' });
      expect(mockRenameFile).toHaveBeenCalledWith({ newPath: 'projB', path: 'projA' });
    });

    it('leaves a private environment directory on the public drive out of the root listing', async () => {
      mockListStorageDirectories.mockResolvedValue([
        { id: instanceId, isPrivate: true, workingDirectory: 'secret' },
      ]);
      mockListFiles.mockResolvedValue({
        entries: [
          { isDirectory: true, name: 'projA', path: 'projA' },
          { isDirectory: true, name: 'secret', path: 'secret' },
        ],
        path: '',
        truncated: false,
      });
      const caller = sandboxStorageRouter.createCaller(ctx);

      const listing = await caller.listFiles({});

      expect(listing.entries.map((entry) => entry.name)).toEqual(['projA']);
      await expect(caller.readFile({ path: 'secret/key' })).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
    });

    // A personal drive is its owner's alone: nothing on it is hidden from them.
    it('hides nothing on the personal drive', async () => {
      mockListStorageDirectories.mockResolvedValue([
        { id: instanceId, isPrivate: true, workingDirectory: 'secret' },
      ]);
      mockListFiles.mockResolvedValue({
        entries: [{ isDirectory: true, name: 'secret', path: 'secret' }],
        path: '',
        truncated: false,
      });

      const listing = await sandboxStorageRouter.createCaller(ctx).listFiles({ drive: 'personal' });

      expect(listing.entries.map((entry) => entry.name)).toEqual(['secret']);
      expect(mockResolveClaim).toHaveBeenCalledWith(expect.objectContaining({ drive: 'personal' }));
    });

    it("refuses a read outside the instance's directory", async () => {
      mockInstanceFindById.mockResolvedValue({ id: instanceId, workingDirectory: 'work' });

      for (const path of ['other/a.txt', 'workshop/a.txt']) {
        await expect(
          sandboxStorageRouter.createCaller(ctx).readFile({ instanceId, path }),
        ).rejects.toThrow('PATH_OUTSIDE_INSTANCE');
      }
      expect(mockReadFile).not.toHaveBeenCalled();
    });

    it("lists the instance's own directory when no path is given", async () => {
      mockInstanceFindById.mockResolvedValue({ id: instanceId, workingDirectory: 'work' });
      mockListFiles.mockResolvedValue({ entries: [] });

      await sandboxStorageRouter.createCaller(ctx).listFiles({ instanceId });

      expect(mockInstanceFindById).toHaveBeenCalledWith(instanceId);
      expect(mockListFiles).toHaveBeenCalledWith(expect.objectContaining({ path: 'work' }));
    });

    it("lists a conversation's own folder when it names a topic and no path", async () => {
      mockResolveSessionConfig.mockResolvedValue({ cwd: 'projA', mode: 'drive' });
      mockListFiles.mockResolvedValue({ entries: [] });

      await sandboxStorageRouter.createCaller(ctx).listFiles({ topicId: 'topic-1' });
      expect(mockListFiles).toHaveBeenLastCalledWith(
        expect.objectContaining({ path: 'projA', topicId: 'topic-1' }),
      );

      // A temporary conversation has no folder of its own: the drive's root.
      mockResolveSessionConfig.mockResolvedValue({ mode: 'ephemeral' });
      await sandboxStorageRouter.createCaller(ctx).listFiles({ topicId: 'topic-1' });
      expect(mockListFiles).toHaveBeenLastCalledWith(
        expect.objectContaining({ path: undefined, topicId: 'topic-1' }),
      );
    });
  });

  describe('resolveSessionPlacement', () => {
    it('describes a run that keeps its files on the drive', async () => {
      mockResolveSessionConfig.mockResolvedValue({
        claim: { key: 'ws-org-1', quotaBytes: 1024 },
        cwd: 'reports',
        drive: 'public',
        mode: 'drive',
      });

      await expect(
        sandboxStorageRouter.createCaller(ctx).resolveSessionPlacement({ topicId: 'tpc-1' }),
      ).resolves.toEqual({ cwd: 'reports', drive: 'public', mode: 'drive' });
    });

    it('answers null for a topic with no drive at all', async () => {
      mockResolveSessionConfig.mockResolvedValue({
        claim: null,
        drive: 'public',
        mode: 'ephemeral',
      });

      await expect(
        sandboxStorageRouter.createCaller(ctx).resolveSessionPlacement({ topicId: 'tpc-1' }),
      ).resolves.toBeNull();
    });

    // A pick on a drive that has gone read-only is not "no drive": read as
    // one, the Files panel listed a temporary sandbox the topic is refused.
    it('names a retired drive instead of answering null', async () => {
      mockResolveSessionConfig.mockResolvedValue({
        claim: null,
        drive: 'public',
        executionBlocked: 'This sandbox drive is no longer writable.',
        mode: 'ephemeral',
      });

      await expect(
        sandboxStorageRouter.createCaller(ctx).resolveSessionPlacement({ topicId: 'tpc-1' }),
      ).resolves.toEqual({ blocked: 'SANDBOX_DRIVE_RETIRED', drive: 'public', mode: 'ephemeral' });
      expect(mockResolveSessionConfig).toHaveBeenCalledWith(
        expect.not.objectContaining({ forExecution: true }),
      );
    });
  });

  describe('workspace storage', () => {
    const info = {
      dir: '/mnt/workspace/ws-user_1',
      key: 'ws-user_1',
      quotaBytes: 8_589_934_592,
      status: 'active',
      usageBytes: 166_731,
      usageCheckedAt: '2026-09-23T05:11:00.767Z',
    };

    it('reads the stored figure without measuring', async () => {
      // A page load must not walk the volume, and must not stamp the workspace
      // as active — that is the signal an idle sweep selects on.
      mockGetWorkspace.mockResolvedValue(info);
      const caller = sandboxStorageRouter.createCaller(ctx);

      await expect(caller.getStorage()).resolves.toMatchObject({ usageBytes: 166_731 });
      expect(mockRefreshUsage).not.toHaveBeenCalled();
    });

    it('measures only when the caller asks', async () => {
      mockRefreshUsage.mockResolvedValue({ ...info, usageBytes: 4_096 });
      const caller = sandboxStorageRouter.createCaller(ctx);

      await expect(caller.refreshStorageUsage()).resolves.toMatchObject({ usageBytes: 4_096 });
      expect(mockRefreshUsage).toHaveBeenCalledTimes(1);
    });

    it('refuses to measure without a workspace claim', async () => {
      mockResolveClaim.mockResolvedValue(null);
      const caller = sandboxStorageRouter.createCaller(ctx);

      await expect(caller.refreshStorageUsage()).rejects.toMatchObject({ code: 'FORBIDDEN' });
      expect(mockRefreshUsage).not.toHaveBeenCalled();
    });
  });
});
