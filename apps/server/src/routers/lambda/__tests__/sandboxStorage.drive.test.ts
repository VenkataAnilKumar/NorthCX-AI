// @vitest-environment node
import { deriveSandboxStorageKey } from '@northcx/builtin-tool-cloud-sandbox';
import { getTestDB } from '@northcx/database/test-utils';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  environmentInstances,
  environments,
  users,
  workspaceMembers,
  workspaces,
} from '@/database/schemas';
import { sandboxStorageBinding } from '@/server/services/sandbox/binding';
import { SandboxStorageFilesError } from '@/server/services/sandbox/storageFiles';

import { sandboxStorageRouter } from '../sandboxStorage';

/**
 * The drive and the environment folders still on it, against a real database:
 * what the routers write, what they refuse, and what a shared drive shows each
 * member. Only the execution plane and the entitlement are stubbed; every row
 * is read back from Postgres.
 */
const serverDB = await getTestDB();
const ownerId = 'drive-owner';
const memberId = 'drive-member';
// Word characters only, like every workspace id the platform issues: it is
// what lets a member drive's key split back into workspace and member.
const workspaceId = 'drive_workspace';
const STORAGE_KEY = `ws-org-${workspaceId}`;
const personalKey = (userId: string) => `ws-mem-${workspaceId}-${userId}`;

const plane = vi.hoisted(() => ({
  analyzeStorage: vi.fn(),
  createDirectory: vi.fn(),
  deleteFile: vi.fn(),
  deletePaths: vi.fn(),
  exportFile: vi.fn(),
  getStorage: vi.fn(),
  listFiles: vi.fn(),
  renameFile: vi.fn(),
  writeFile: vi.fn(),
}));

const entitlement = vi.hoisted(() => ({ claim: vi.fn() }));

/** The sandbox a download runs its packing command in, and how it was addressed. */
const downloads = vi.hoisted(() => ({ callTool: vi.fn(), createSandboxService: vi.fn() }));

/** The storage key of every client the router made, in order: whose drive each call reached. */
const reached = vi.hoisted(() => [] as (string | undefined)[]);

vi.mock('@/business/server/trpc-middlewares/workspaceAuth', async (importOriginal) => {
  // Only the workspace gate is replaced; the other middlewares stay as they are.
  const actual = await importOriginal<Record<string, unknown>>();
  const mod = await vi.importActual<{ trpc: any }>('@/libs/trpc/lambda/init');
  return { ...actual, wsCompatProcedure: mod.trpc.procedure };
});

vi.mock('@/libs/trpc/lambda/middleware', () => ({
  serverDatabase: async (opts: any) => opts.next({ ctx: { ...opts.ctx, serverDB } }),
}));

vi.mock('@/server/services/sandbox', async () => {
  const binding = await vi.importActual<any>('@/server/services/sandbox/binding');

  return {
    ...binding,
    ...(await vi.importActual<object>('@/server/services/sandbox/driveAccess')),
    ...(await vi.importActual<object>('@/server/services/sandbox/driveUsage')),
    createSandboxService: downloads.createSandboxService,
    forgetDriveFolders: vi.fn(),
    resolveSandboxSessionConfig: vi.fn(),
    resolveSandboxStorageClaim: entitlement.claim,
  };
});

vi.mock('@/server/services/market', () => ({
  MarketService: vi.fn(function (options: { userInfo?: { sandboxStorage?: { key?: string } } }) {
    return {
      getSandboxStorageClient: () => {
        reached.push(options?.userInfo?.sandboxStorage?.key);
        return plane;
      },
    };
  }),
}));

vi.mock('@/server/services/file', () => ({
  FileService: vi.fn(function () {
    return {
      createDownloadUrl: async (key: string, name: string) => `https://files/${key}?as=${name}`,
      createPreSignedUrlForPreview: async (key: string) => `https://files/${key}?inline`,
      createPreSignedUpload: async (key: string) => ({ url: `https://upload/${key}` }),
      deleteFile: async () => undefined,
      deleteFiles: async () => undefined,
      listFileKeys: async () => [],
    };
  }),
}));

const asMember = (userId: string) => ({ serverDB, userId, workspaceId }) as any;
const drive = (userId = ownerId) => sandboxStorageRouter.createCaller(asMember(userId));

const notFound = () => new SandboxStorageFilesError('not found', 404);

const reset = async () => {
  await serverDB.delete(environmentInstances);
  await serverDB.delete(environments);
  await serverDB.delete(workspaceMembers).where(eq(workspaceMembers.workspaceId, workspaceId));
  await serverDB.delete(workspaces).where(eq(workspaces.id, workspaceId));
  await serverDB.delete(users).where(eq(users.id, ownerId));
  await serverDB.delete(users).where(eq(users.id, memberId));
};

beforeEach(async () => {
  await reset();
  await serverDB.insert(users).values([{ id: ownerId }, { id: memberId }]);
  await serverDB
    .insert(workspaces)
    .values({ id: workspaceId, name: 'Team', primaryOwnerId: ownerId, slug: workspaceId });
  // The real key for the drive asked about, the way the entitlement derives it.
  entitlement.claim.mockReset().mockImplementation(async (scope: any) => {
    const key = deriveSandboxStorageKey(scope);
    return key ? { key, quotaBytes: 1 } : null;
  });
  reached.length = 0;
  plane.getStorage.mockReset().mockImplementation(async () => ({ usageBytes: 10 }));
  plane.createDirectory.mockReset().mockImplementation(async ({ path }) => ({ path }));
  plane.deleteFile.mockReset().mockImplementation(async ({ path }) => ({ path }));
  plane.analyzeStorage.mockReset();
  plane.deletePaths.mockReset().mockImplementation(async ({ paths }) => ({
    deleted: paths,
    done: true,
    freedBytes: 0,
    missing: [],
    pending: [],
  }));
  // A storage service that cannot export, so a download packs in a sandbox
  // unless a case says otherwise.
  plane.exportFile
    .mockReset()
    .mockRejectedValue(new SandboxStorageFilesError('no', 501, 'EXPORT_UNAVAILABLE'));
  plane.listFiles.mockReset().mockRejectedValue(notFound());
  plane.renameFile.mockReset().mockImplementation(async ({ newPath }) => ({ path: newPath }));
  plane.writeFile.mockReset().mockImplementation(async ({ path }) => ({ path }));
  downloads.callTool.mockReset();
  downloads.createSandboxService.mockReset().mockImplementation(() => ({
    callTool: downloads.callTool,
    capabilities: { shell: true },
  }));
});

afterEach(reset);

/** A folder on the public drive that belongs to an environment, from before they were retired. */
const folderFromBefore = async (
  userId: string,
  name: string,
  visibility: 'private' | 'public' = 'private',
) => {
  const [environment] = await serverDB
    .insert(environments)
    .values({ configuration: { sources: [] }, name, userId, visibility, workspaceId })
    .returning();
  await serverDB.insert(environmentInstances).values({
    ...sandboxStorageBinding(STORAGE_KEY),
    configurationSnapshot: { sources: [] },
    environmentId: environment.id,
    name,
    workingDirectory: name,
  });
};

describe("a member's personal drive", () => {
  it('is reached only by its owner', async () => {
    plane.listFiles.mockResolvedValue({ entries: [], path: '', truncated: false });
    await drive(ownerId).listFiles({ drive: 'personal' });
    await drive(memberId).listFiles({ drive: 'personal' });

    // Each member's call went to their own drive, and neither reached the other's.
    expect(reached).toEqual([personalKey(ownerId), personalKey(memberId)]);
  });
});

describe('the public drive', () => {
  it('is the same drive for every member', async () => {
    plane.listFiles.mockResolvedValue({ entries: [], path: '', truncated: false });
    await drive(ownerId).listFiles({ drive: 'public' });
    await drive(memberId).listFiles({});

    expect(reached).toEqual([STORAGE_KEY, STORAGE_KEY]);
  });

  it('refuses to move or delete a folder that holds one', async () => {
    // Renaming `projects` would carry `projects/secret` out from under the
    // path that keeps it hidden, into the open on the public drive.
    await folderFromBefore(ownerId, 'projects/secret');

    await expect(
      drive(memberId).renameFile({ newPath: 'projects-old', path: 'projects' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN', message: 'PATH_HOLDS_HIDDEN' });
    await expect(
      drive(ownerId).removeFile({ path: 'projects', recursive: true }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN', message: 'PATH_HOLDS_HIDDEN' });
    expect(plane.renameFile).not.toHaveBeenCalled();
    expect(plane.deleteFile).not.toHaveBeenCalled();
  });

  it('lets every member create, rename and delete ordinary folders at the root', async () => {
    await drive(memberId).createDirectory({ path: 'projB' });
    await drive(memberId).renameFile({ newPath: 'projC', path: 'projB' });
    await drive(memberId).removeFile({ path: 'projC', recursive: true });

    expect(plane.createDirectory).toHaveBeenCalledWith({ path: 'projB' });
    expect(plane.renameFile).toHaveBeenCalledWith({ newPath: 'projC', path: 'projB' });
    expect(plane.deleteFile).toHaveBeenCalledWith({ path: 'projC', recursive: true });
  });

  it('treats a shared environment folder as an ordinary folder', async () => {
    await folderFromBefore(ownerId, 'atlas', 'public');
    plane.writeFile.mockResolvedValue({ path: 'atlas/notes.md' });
    plane.renameFile.mockResolvedValue({ path: 'atlas-old' });

    await expect(
      drive(ownerId).writeFile({ content: 'x', path: 'atlas/notes.md' }),
    ).resolves.toMatchObject({ path: 'atlas/notes.md' });
    await expect(
      drive(memberId).renameFile({ newPath: 'atlas-old', path: 'atlas' }),
    ).resolves.toMatchObject({ path: 'atlas-old' });
    expect(plane.writeFile).toHaveBeenCalled();
    expect(plane.renameFile).toHaveBeenCalled();
  });
});

describe('analyzing and cleaning up the drive', () => {
  const analysis = {
    result: {
      categories: [{ bytes: 300, category: 'other', items: 3 }],
      items: [
        {
          bytes: 100,
          category: 'other',
          isDirectory: false,
          path: 'projA/a.bin',
          regenerable: false,
        },
        {
          bytes: 100,
          category: 'other',
          isDirectory: false,
          path: 'secret/key',
          regenerable: false,
        },
        {
          bytes: 150,
          category: 'dependencies',
          isDirectory: true,
          path: 'projects',
          regenerable: true,
        },
      ],
      largestDirectories: [
        { bytes: 200, path: 'projects' },
        { bytes: 100, path: 'projects/secret' },
        { bytes: 100, path: 'projA' },
      ],
      largestFiles: [
        { bytes: 100, category: 'other', path: 'secret/key' },
        { bytes: 100, category: 'other', path: 'projA/a.bin' },
      ],
      totalBytes: 300,
    },
    scannedBytes: 300,
    status: 'done',
  };

  it('names nothing inside a hidden directory, nor the folder holding one, but keeps the totals', async () => {
    await folderFromBefore(ownerId, 'secret');
    await folderFromBefore(ownerId, 'projects/secret');
    plane.analyzeStorage.mockResolvedValue(analysis);

    const seen = await drive(memberId).analyzeStorage({ restart: true });

    expect(plane.analyzeStorage).toHaveBeenCalledWith(expect.objectContaining({ restart: true }));
    expect(seen.result?.totalBytes).toBe(300);
    expect(seen.result?.items.map((item) => item.path)).toEqual(['projA/a.bin']);
    expect(seen.result?.largestFiles.map((entry) => entry.path)).toEqual(['projA/a.bin']);
    expect(seen.result?.largestDirectories.map((entry) => entry.path)).toEqual(['projA']);
  });

  it('shows the owner of a personal drive everything', async () => {
    plane.analyzeStorage.mockResolvedValue(analysis);

    const seen = await drive(ownerId).analyzeStorage({ drive: 'personal' });

    expect(reached).toEqual([personalKey(ownerId)]);
    expect(seen.result?.items).toHaveLength(3);
  });

  it('deletes a batch once, with duplicates collapsed and the flag passed on', async () => {
    const result = await drive(memberId).deleteFiles({
      paths: ['projA/node_modules', 'projA/node_modules', 'b.zip'],
      regenerableOnly: true,
    });

    expect(plane.deletePaths).toHaveBeenCalledWith(
      expect.objectContaining({ paths: ['projA/node_modules', 'b.zip'], regenerableOnly: true }),
    );
    expect(result.done).toBe(true);
  });

  it('refuses a batch that reaches a hidden directory, deleting nothing', async () => {
    await folderFromBefore(ownerId, 'projects/secret');

    await expect(
      drive(memberId).deleteFiles({ paths: ['projA/a.bin', 'projects'] }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN', message: 'PATH_HOLDS_HIDDEN' });
    await expect(
      drive(memberId).deleteFiles({ paths: ['projects/secret/key'] }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(drive(memberId).deleteFiles({ paths: ['.sandbox/envs'] })).rejects.toThrow();
    expect(plane.deletePaths).not.toHaveBeenCalled();
  });

  it('passes a refusal of non-regenerable paths through as its code', async () => {
    plane.deletePaths.mockRejectedValue(
      new SandboxStorageFilesError('not regenerable', 400, 'storage_paths_not_regenerable'),
    );

    await expect(
      drive(memberId).deleteFiles({ paths: ['notes.md'], regenerableOnly: true }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST', message: 'storage_paths_not_regenerable' });
  });
});

describe('drive usage', () => {
  it("shows an admin each member's personal drive usage and nothing else of it", async () => {
    await serverDB.insert(workspaceMembers).values([
      { role: 'owner', userId: ownerId, workspaceId },
      { role: 'member', userId: memberId, workspaceId },
    ]);
    plane.getStorage.mockImplementation(async () => ({
      usageBytes: 5,
      workspaceUsageBytes: 15,
    }));

    const asAdmin = await sandboxStorageRouter
      .createCaller({ ...asMember(ownerId), workspaceRole: 'owner' })
      .getDriveUsage();
    const asMemberView = await sandboxStorageRouter
      .createCaller({ ...asMember(memberId), workspaceRole: 'member' })
      .getDriveUsage();

    expect(asAdmin).toMatchObject({
      drives: [
        { drive: 'public', usageBytes: 5 },
        { drive: 'personal', usageBytes: 5 },
      ],
      members: [{ usageBytes: 5, userId: memberId }],
      quotaBytes: 1,
      totalUsageBytes: 15,
    });
    expect(asMemberView.members).toBeNull();
    // The usage read is the only call made with the member's key.
    expect(plane.listFiles).not.toHaveBeenCalled();
  });
});

describe('downloading from the drive', () => {
  const answer = (result: object) =>
    downloads.callTool.mockResolvedValue({
      result: { exitCode: 0, stdout: `NORTHCX_DRIVE_DOWNLOAD_RESULT ${JSON.stringify(result)}\n` },
      success: true,
    });

  /** What the packing command was told to read, decoded from the command. */
  const packed = () => {
    const [, params] = downloads.callTool.mock.calls[0] as [string, { command: string }];
    const payload = /NORTHCX_DRIVE_DOWNLOAD='([^']+)'/.exec(params.command)![1];
    return JSON.parse(Buffer.from(payload, 'base64').toString('utf8'));
  };

  it('zips a folder on the drive it names, leaving a hidden directory inside it out', async () => {
    await folderFromBefore(ownerId, 'projects/secret');
    answer({ contentType: 'application/zip', kind: 'directory', ok: true, size: 7 });

    const result = await drive(memberId).prepareDownload({ drive: 'public', path: 'projects' });

    expect(result).toMatchObject({ fileName: 'projects.zip', kind: 'directory', size: 7 });
    expect(result.url).toMatch(/^https:\/\/files\/sandbox-drive-downloads\/.+\?as=projects\.zip$/);
    expect(downloads.createSandboxService).toHaveBeenCalledWith(
      expect.objectContaining({
        sandboxMode: 'drive',
        topicId: `sandbox-drive-download:${STORAGE_KEY}`,
        userId: memberId,
      }),
    );
    expect(packed()).toMatchObject({ hidden: ['projects/secret'], path: 'projects' });
  });

  it('exports a public folder through the storage service, without a sandbox', async () => {
    await folderFromBefore(ownerId, 'projects/secret');
    plane.exportFile.mockResolvedValue({
      contentType: 'application/zip',
      kind: 'directory',
      size: 7,
    });

    const result = await drive(memberId).prepareDownload({ drive: 'public', path: 'projects' });

    expect(result).toMatchObject({ fileName: 'projects.zip', kind: 'directory', size: 7 });
    expect(plane.exportFile).toHaveBeenCalledWith(
      expect.objectContaining({
        hidden: ['projects/secret'],
        path: 'projects',
        uploadUrl: expect.stringContaining('sandbox-drive-downloads/'),
      }),
      { signal: expect.any(AbortSignal) },
    );
    expect(reached.at(-1)).toBe(STORAGE_KEY);
    expect(downloads.callTool).not.toHaveBeenCalled();
  });

  it('says what an export refused in codes the client translates', async () => {
    plane.exportFile.mockRejectedValue(
      new SandboxStorageFilesError('gone', 404, 'EXPORT_NOT_FOUND'),
    );
    await expect(
      drive(memberId).prepareDownload({ drive: 'public', path: 'gone' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', message: 'PATH_NOT_FOUND' });

    plane.exportFile.mockRejectedValue(
      new SandboxStorageFilesError('upload', 500, 'EXPORT_UPLOAD_FAILED'),
    );
    // A 500, never a 502: the edge replaces a 502's body and the code is lost.
    await expect(
      drive(memberId).prepareDownload({ drive: 'public', path: 'projects' }),
    ).rejects.toMatchObject({ code: 'INTERNAL_SERVER_ERROR', message: 'DOWNLOAD_FAILED' });
    expect(downloads.callTool).not.toHaveBeenCalled();
  });

  it("downloads from the caller's own personal drive", async () => {
    answer({ contentType: 'text/plain', kind: 'file', ok: true, size: 3 });

    await drive(memberId).prepareDownload({ drive: 'personal', path: 'notes.txt' });

    expect(downloads.createSandboxService).toHaveBeenCalledWith(
      expect.objectContaining({ topicId: `sandbox-drive-download:${personalKey(memberId)}` }),
    );
    expect(packed()).toMatchObject({ hidden: [], path: 'notes.txt' });
  });

  it('answers a hidden directory as if it were not there, without starting a sandbox', async () => {
    await folderFromBefore(ownerId, 'secret');

    await expect(
      drive(ownerId).prepareDownload({ drive: 'public', path: 'secret/.env' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', message: 'PATH_NOT_FOUND' });
    expect(downloads.callTool).not.toHaveBeenCalled();
  });

  it('says a folder is too large in a code the client translates', async () => {
    answer({ code: 'TOO_LARGE', ok: false });

    await expect(drive(ownerId).prepareDownload({ path: 'big' })).rejects.toMatchObject({
      code: 'PAYLOAD_TOO_LARGE',
      message: 'DOWNLOAD_TOO_LARGE',
    });
  });

  it('previews a file inline, through the same read rules as a download', async () => {
    answer({ contentType: 'image/png', kind: 'file', ok: true, size: 5 });

    const result = await drive(memberId).preparePreview({ drive: 'public', path: 'shots/a.png' });

    expect(result).toMatchObject({ contentType: 'image/png', fileName: 'a.png', kind: 'file' });
    expect(result.url).toMatch(/^https:\/\/files\/sandbox-drive-downloads\/.+\?inline$/);
    expect(packed()).toMatchObject({ fileOnly: true, path: 'shots/a.png' });
  });

  it('refuses to preview a hidden directory, and a folder in a code the client translates', async () => {
    await folderFromBefore(ownerId, 'secret');

    await expect(
      drive(ownerId).preparePreview({ drive: 'public', path: 'secret/a.txt' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', message: 'PATH_NOT_FOUND' });
    expect(downloads.callTool).not.toHaveBeenCalled();

    answer({ code: 'NOT_A_FILE', ok: false });
    await expect(drive(ownerId).preparePreview({ path: 'projects' })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      message: 'PREVIEW_NOT_A_FILE',
    });
  });
});
