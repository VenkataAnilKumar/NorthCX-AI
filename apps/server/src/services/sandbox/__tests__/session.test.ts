import type { NorthCXDatabase } from '@northcx/database';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getSandboxStorageAccess: vi.fn(),
  driveFolderExists: vi.fn(),
  EnvironmentInstanceModel: vi.fn(),
  listStorageDirectories: vi.fn(),
  TopicModel: vi.fn(),
  findById: vi.fn(),
  getAgentVisibility: vi.fn(),
  findInstanceById: vi.fn(),
  resolveSandboxStorageClaim: vi.fn(),
}));

const { findById, findInstanceById, getAgentVisibility, resolveSandboxStorageClaim } = mocks;

vi.mock('@/business/server/sandboxStorageAccess', () => ({
  getSandboxStorageAccess: mocks.getSandboxStorageAccess,
}));

vi.mock('../entitlement', () => ({
  resolveSandboxStorageClaim: mocks.resolveSandboxStorageClaim,
}));

vi.mock('@/database/models/topic', () => ({
  TopicModel: mocks.TopicModel,
}));

vi.mock('@/database/models/agent', () => ({
  AgentModel: vi.fn(function () {
    return { getAgentVisibility: mocks.getAgentVisibility };
  }),
}));

vi.mock('@/database/models/environmentInstance', () => ({
  EnvironmentInstanceModel: mocks.EnvironmentInstanceModel,
}));

vi.mock('../driveFolder', () => ({
  driveFolderExists: mocks.driveFolderExists,
}));

const { resolveSandboxSessionConfig } = await import('../session');
const { SandboxExecutionBlockedError } = await import('../errors');

const serverDB = {} as NorthCXDatabase;
const CLAIM = { key: 'ws-user_1', quotaBytes: 2048 };
const INSTANCE_ID = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';

const resolve = (overrides: Record<string, unknown> = {}) =>
  resolveSandboxSessionConfig({
    isShareVisitorRun: false,
    serverDB,
    topicId: 'topic-1',
    userId: 'user_1',
    ...overrides,
  });

describe('resolveSandboxSessionConfig', () => {
  beforeEach(() => {
    mocks.getSandboxStorageAccess.mockReset();
    resolveSandboxStorageClaim.mockReset();
    findById.mockReset();
    findInstanceById.mockReset();
    getAgentVisibility.mockReset();
    mocks.EnvironmentInstanceModel.mockReset();
    mocks.TopicModel.mockReset();
    mocks.TopicModel.mockImplementation(function () {
      return { findById };
    });
    // A stored instance always names its drive; a fixture that does not say
    // is on the drive this scope resolves to by default.
    mocks.EnvironmentInstanceModel.mockImplementation(function (
      _db: unknown,
      userId: string,
      workspaceId?: string,
    ) {
      const providerScope = workspaceId ? `ws-org-${workspaceId}` : `ws-${userId}`;

      return {
        findById: async (id: string) => {
          const row = await findInstanceById(id);
          return row ? { providerScope, ...row } : row;
        },
        listStorageDirectories: mocks.listStorageDirectories,
      };
    });
    mocks.driveFolderExists.mockReset();
    mocks.driveFolderExists.mockResolvedValue(true);
    mocks.listStorageDirectories.mockReset();
    mocks.listStorageDirectories.mockResolvedValue([]);
    resolveSandboxStorageClaim.mockResolvedValue(CLAIM);
    findById.mockResolvedValue({
      metadata: { sandboxInstanceId: INSTANCE_ID },
    });
    findInstanceById.mockResolvedValue({
      id: INSTANCE_ID,
      workingDirectory: 'projects/atlas',
    });
  });

  // T-14825: the cloud sandbox is not set up from an environment any more. A
  // conversation still bound to a legacy environment directory runs in that
  // directory as a plain folder on the drive — its files stay where they are.
  it('keeps a blocked legacy placement out of device preparation and refuses sandbox execution', async () => {
    mocks.getSandboxStorageAccess.mockReturnValue({
      quotaBytes: 5,
      readOnly: true,
      startsAt: '2026-01-10T00:00:00Z',
    });
    findById.mockResolvedValue({
      createdAt: new Date('2026-01-01'),
      metadata: { sandboxWorkingDirectory: '.' },
    });
    await expect(resolve()).resolves.toMatchObject({
      claim: null,
      executionBlocked: expect.any(String),
    });
    await expect(resolve({ forExecution: true })).rejects.toThrow('Choose a cloud machine');
    // Typed, so a route answers it with a 4xx instead of a 500.
    await expect(resolve({ forExecution: true })).rejects.toBeInstanceOf(
      SandboxExecutionBlockedError,
    );
    expect(mocks.driveFolderExists).not.toHaveBeenCalled();
  });

  it.each(['.', 'files'])(
    'keeps the same drive and folder across grace-period executions (%s)',
    async (folder) => {
      mocks.getSandboxStorageAccess.mockReturnValue({
        quotaBytes: CLAIM.quotaBytes,
        readOnly: false,
        startsAt: '2026-01-10T00:00:00Z',
      });
      findById.mockResolvedValue({
        createdAt: new Date('2026-01-01'),
        metadata: { sandboxWorkingDirectory: folder },
      });
      for (let run = 0; run < 2; run++) {
        const placement = await resolve({ forExecution: true });
        expect(placement).toMatchObject({ claim: CLAIM, drive: 'personal', mode: 'drive' });
        expect(placement.cwd).toBe(folder === '.' ? undefined : folder);
      }
    },
  );

  it('falls back to a temporary sandbox without blocking once a retired drive has no quota', async () => {
    mocks.getSandboxStorageAccess.mockReturnValue({
      quotaBytes: null,
      readOnly: true,
      startsAt: '2026-01-10T00:00:00Z',
    });
    findById.mockResolvedValue({
      createdAt: new Date('2026-01-01'),
      metadata: { sandboxWorkingDirectory: '.' },
    });
    const placement = await resolve({ forExecution: true });
    expect(placement).toEqual({
      claim: null,
      drive: 'personal',
      mode: 'ephemeral',
    });
    expect(placement.executionBlocked).toBeUndefined();
    expect(resolveSandboxStorageClaim).not.toHaveBeenCalled();
    expect(mocks.driveFolderExists).not.toHaveBeenCalled();
  });

  it('drops a stale drive binding on a newly created topic during the grace period', async () => {
    mocks.getSandboxStorageAccess.mockReturnValue({
      quotaBytes: 5,
      readOnly: false,
      startsAt: '2026-01-10T00:00:00Z',
    });
    findById.mockResolvedValue({
      createdAt: new Date('2026-01-11'),
      metadata: { sandboxWorkingDirectory: '.' },
    });
    await expect(resolve({ forExecution: true })).resolves.toMatchObject({
      claim: null,
      mode: 'ephemeral',
    });
    expect(resolveSandboxStorageClaim).not.toHaveBeenCalled();
  });

  it('runs a legacy environment directory as a folder, without its environment', async () => {
    await expect(resolve()).resolves.toEqual({
      claim: CLAIM,
      drive: 'personal',
      cwd: 'projects/atlas',
      mode: 'drive',
    });
  });

  // The row outlives a folder renamed or deleted through the drive browser:
  // the run falls back like any other missing folder instead of a bad cwd.
  it("falls back when a legacy instance's folder is gone from the drive", async () => {
    mocks.driveFolderExists.mockResolvedValue(false);

    await expect(resolve()).resolves.toEqual({
      claim: CLAIM,
      drive: 'personal',
      fallback: 'directoryMissing',
      mode: 'ephemeral',
    });
    expect(mocks.driveFolderExists).toHaveBeenCalledWith(
      expect.objectContaining({ claim: CLAIM, path: 'projects/atlas' }),
    );
  });

  // Neither the definition the instance was built from, nor its snapshot, nor
  // the checkout its build left on local disk come along.
  it("leaves the instance's definition, snapshot and checkout behind", async () => {
    findInstanceById.mockResolvedValue({
      configurationSnapshot: {
        bootstrapCommand: 'pnpm install',
        env: { NODE_ENV: 'production' },
        sources: [{ kind: 'git', url: 'https://github.com/a/b' }],
      },
      id: INSTANCE_ID,
      status: 'ready',
      workingDirectory: 'projects/atlas',
    });

    const config = await resolve();
    expect(config).toEqual({
      claim: CLAIM,
      cwd: 'projects/atlas',
      drive: 'personal',
      mode: 'drive',
    });
    expect(config).not.toHaveProperty('environment');
    expect(config).not.toHaveProperty('specification');
    expect(config).not.toHaveProperty('workingDir');
  });

  // Without an entitlement the execution plane routes to the ephemeral sandbox
  // whatever the request says, so reading the topic buys nothing. Leaving the
  // chosen instance untouched on the topic is what lets a resubscription resume
  // exactly where the user left off.
  it('looks no further than the drive when there is no entitlement', async () => {
    resolveSandboxStorageClaim.mockResolvedValue(null);
    findById.mockResolvedValue({ metadata: { sandboxWorkingDirectory: 'reports' } });

    await expect(resolve()).resolves.toEqual({
      claim: null,
      drive: 'personal',
      mode: 'ephemeral',
    });
    expect(mocks.driveFolderExists).not.toHaveBeenCalled();
  });

  // The claim is independent of the placement: the drive exists whether or not
  // THIS topic writes to it, and the file browser reads it from a temporary
  // topic just as well. A mode left on an old topic chooses nothing any more.
  it('keeps the claim on a topic that picked nothing', async () => {
    for (const metadata of [{}, { sandboxMode: 'persistent' }]) {
      findById.mockResolvedValue({ metadata });
      await expect(resolve()).resolves.toEqual({
        claim: CLAIM,
        drive: 'personal',
        mode: 'ephemeral',
      });
    }
    expect(findInstanceById).not.toHaveBeenCalled();
  });

  describe("a workspace member's drives", () => {
    it('issues the claim for the drive the topic picked', async () => {
      findById.mockResolvedValue({
        metadata: { sandboxDrive: 'personal', sandboxWorkingDirectory: 'notes' },
      });

      await expect(resolve({ workspaceId: 'ws1' })).resolves.toEqual({
        claim: CLAIM,
        cwd: 'notes',
        drive: 'personal',
        mode: 'drive',
      });
      expect(resolveSandboxStorageClaim).toHaveBeenCalledWith(
        expect.objectContaining({ drive: 'personal', userId: 'user_1', workspaceId: 'ws1' }),
      );
    });

    it('lets a member work at the root of their personal drive', async () => {
      findById.mockResolvedValue({
        metadata: { sandboxDrive: 'personal', sandboxWorkingDirectory: '.' },
      });

      await expect(resolve({ workspaceId: 'ws1' })).resolves.toEqual({
        claim: CLAIM,
        drive: 'personal',
        mode: 'drive',
      });
    });

    it('runs an environment directory on the drive it is on, whatever the topic says', async () => {
      findById.mockResolvedValue({
        metadata: { sandboxDrive: 'public', sandboxInstanceId: INSTANCE_ID },
      });
      findInstanceById.mockResolvedValue({
        id: INSTANCE_ID,
        providerScope: 'ws-mem-ws1-user_1',
        workingDirectory: 'atlas',
      });

      await expect(resolve({ workspaceId: 'ws1' })).resolves.toMatchObject({
        cwd: 'atlas',
        drive: 'personal',
        mode: 'drive',
      });
    });

    it("refuses an instance on another member's personal drive", async () => {
      findInstanceById.mockResolvedValue({
        id: INSTANCE_ID,
        providerScope: 'ws-mem-ws1-user_2',
        workingDirectory: 'atlas',
      });

      await expect(resolve({ workspaceId: 'ws1' })).resolves.toMatchObject({
        fallback: 'instanceUnavailable',
        mode: 'ephemeral',
      });
    });

    // From before members had drives of their own: hidden on the public drive
    // and not run in, because every member can reach that drive.
    it('asks for a rebuild of a private environment directory left on the public drive', async () => {
      mocks.listStorageDirectories.mockResolvedValue([
        { id: INSTANCE_ID, isPrivate: true, workingDirectory: 'projects/atlas' },
      ]);

      await expect(resolve({ workspaceId: 'ws1' })).resolves.toEqual({
        claim: CLAIM,
        drive: 'public',
        fallback: 'instanceRebuildRequired',
        mode: 'ephemeral',
      });
    });
  });

  describe('a folder on the drive', () => {
    it('runs as a drive in the folder it picked', async () => {
      findById.mockResolvedValue({ metadata: { sandboxWorkingDirectory: 'reports/q3' } });

      await expect(resolve()).resolves.toEqual({
        claim: CLAIM,
        drive: 'personal',
        cwd: 'reports/q3',
        mode: 'drive',
      });
      expect(mocks.driveFolderExists).toHaveBeenCalledWith(
        expect.objectContaining({ claim: CLAIM, path: 'reports/q3' }),
      );
    });

    it('runs at the root of a personal drive, which needs no check', async () => {
      findById.mockResolvedValue({ metadata: { sandboxWorkingDirectory: '.' } });

      await expect(resolve()).resolves.toEqual({ claim: CLAIM, drive: 'personal', mode: 'drive' });
      expect(mocks.driveFolderExists).not.toHaveBeenCalled();
    });

    // Every member's folders live under a shared drive's root, and a session
    // there is narrowed to the folder it picked — the root narrows nothing.
    it("refuses a shared drive's root and says why", async () => {
      findById.mockResolvedValue({ metadata: { sandboxWorkingDirectory: '.' } });

      await expect(resolve({ workspaceId: 'ws-1' })).resolves.toEqual({
        claim: CLAIM,
        drive: 'public',
        fallback: 'rootNotAllowed',
        mode: 'ephemeral',
      });
    });

    // Deleted since it was picked: recreating it would bring back an empty
    // folder under a name someone chose to remove.
    it('falls back to a temporary sandbox when the folder is gone', async () => {
      findById.mockResolvedValue({ metadata: { sandboxWorkingDirectory: 'projA' } });
      mocks.driveFolderExists.mockResolvedValue(false);

      await expect(resolve({ workspaceId: 'ws-1' })).resolves.toEqual({
        claim: CLAIM,
        drive: 'public',
        fallback: 'directoryMissing',
        mode: 'ephemeral',
      });
    });

    it('keeps the folder when the drive cannot answer', async () => {
      findById.mockResolvedValue({ metadata: { sandboxWorkingDirectory: 'projA' } });
      mocks.driveFolderExists.mockResolvedValue(undefined);

      await expect(resolve()).resolves.toMatchObject({ cwd: 'projA', mode: 'drive' });
    });

    it('works in a folder inside an environment directory like any other folder', async () => {
      // Environments are one-time initializers now: what one initialized is
      // an ordinary folder, and so is everything inside it.
      findById.mockResolvedValue({ metadata: { sandboxWorkingDirectory: 'atlas/src' } });
      mocks.listStorageDirectories.mockResolvedValue([
        { id: INSTANCE_ID, visible: false, workingDirectory: 'atlas' },
      ]);

      await expect(resolve({ workspaceId: 'ws-1' })).resolves.toEqual({
        claim: CLAIM,
        cwd: 'atlas/src',
        drive: 'public',
        mode: 'drive',
      });
    });

    it('refuses a path that would not survive the fence', async () => {
      findById.mockResolvedValue({ metadata: { sandboxWorkingDirectory: '../other-user' } });

      await expect(resolve()).resolves.toEqual({
        claim: CLAIM,
        drive: 'personal',
        fallback: 'directoryMissing',
        mode: 'ephemeral',
      });
    });

    it('prefers the instance when a topic somehow carries both', async () => {
      findById.mockResolvedValue({
        metadata: { sandboxInstanceId: INSTANCE_ID, sandboxWorkingDirectory: 'projA' },
      });

      await expect(resolve()).resolves.toMatchObject({
        cwd: 'projects/atlas',
        mode: 'drive',
      });
    });
  });

  // Deleted, or never this member's — the model answers the same for both.
  // Failing the call instead would leave the topic unable to run at all until
  // someone edited a database row; the run is temporary and says why.
  it('falls back to a temporary sandbox when the stored instance no longer resolves', async () => {
    findInstanceById.mockResolvedValue(undefined);

    await expect(resolve()).resolves.toEqual({
      claim: CLAIM,
      drive: 'personal',
      fallback: 'instanceUnavailable',
      mode: 'ephemeral',
    });
  });

  // The whole instance goes, not just the directory. Running its packages at
  // the drive root would put one instance's files under another's captured
  // state — silently, which is the failure worth preventing.
  it('drops the whole instance when its directory would not survive the fence', async () => {
    findInstanceById.mockResolvedValue({ id: INSTANCE_ID, workingDirectory: '../other-user' });

    await expect(resolve()).resolves.toEqual({
      claim: CLAIM,
      drive: 'personal',
      fallback: 'instanceUnavailable',
      mode: 'ephemeral',
    });
  });

  // A workspace-public agent runs on its caller's session; a private
  // environment's captured state can hold that caller's credentials. The
  // instance is looked up as the public agent, so a private one does not
  // resolve. The run falls back to a temporary directory, never to the shared
  // workspace root, where the private instance's directory would still be
  // reachable — and the composer tells the person why.
  it('looks the instance up as a public agent inside a workspace', async () => {
    findById.mockResolvedValue({
      agentId: 'agent-shared',
      metadata: { sandboxInstanceId: INSTANCE_ID },
    });
    getAgentVisibility.mockResolvedValue('public');
    findInstanceById.mockResolvedValue(undefined);

    await expect(resolve({ workspaceId: 'ws-1' })).resolves.toEqual({
      claim: CLAIM,
      drive: 'public',
      fallback: 'instanceUnavailable',
      mode: 'ephemeral',
    });
    // The topic is read in the workspace's scope; in the personal scope a
    // workspace topic does not resolve and the run would lose its instance.
    expect(mocks.TopicModel).toHaveBeenCalledWith(serverDB, 'user_1', 'ws-1');
    expect(getAgentVisibility).toHaveBeenCalledWith('agent-shared');
    expect(mocks.EnvironmentInstanceModel).toHaveBeenCalledWith(
      serverDB,
      'user_1',
      'ws-1',
      'public',
    );
  });

  // Personal agents default to 'public' without meaning it, and every
  // personal environment is the owner's own — so no agent read, no narrowing.
  it('does not narrow by agent visibility in personal mode', async () => {
    findById.mockResolvedValue({
      agentId: 'agent-personal',
      metadata: { sandboxInstanceId: INSTANCE_ID },
    });

    await expect(resolve()).resolves.toMatchObject({ cwd: 'projects/atlas', mode: 'drive' });
    expect(getAgentVisibility).not.toHaveBeenCalled();
    expect(mocks.EnvironmentInstanceModel).toHaveBeenCalledWith(
      serverDB,
      'user_1',
      undefined,
      null,
    );
  });

  it('stays ephemeral for a share-visitor run', async () => {
    resolveSandboxStorageClaim.mockResolvedValue(null);

    await expect(resolve({ isShareVisitorRun: true })).resolves.toEqual({
      claim: null,
      drive: 'personal',
      mode: 'ephemeral',
    });
    expect(resolveSandboxStorageClaim).toHaveBeenCalledWith(
      expect.objectContaining({ isShareVisitorRun: true }),
    );
  });

  // A topic read that fails must not fail the tool call; it costs persistence
  // for this turn, which is what every session does today anyway.
  it('degrades to ephemeral when the topic lookup throws', async () => {
    findById.mockRejectedValue(new Error('db down'));

    await expect(resolve()).resolves.toEqual({
      claim: CLAIM,
      drive: 'personal',
      mode: 'ephemeral',
    });
    expect(findById).toHaveBeenCalledTimes(1);
  });

  it('degrades to ephemeral when the instance lookup throws', async () => {
    findInstanceById.mockRejectedValue(new Error('db down'));

    await expect(resolve()).resolves.toEqual({
      claim: CLAIM,
      drive: 'personal',
      mode: 'ephemeral',
    });
  });

  it('needs no topic to resolve the entitlement', async () => {
    await expect(resolve({ topicId: undefined })).resolves.toEqual({
      claim: CLAIM,
      drive: 'personal',
      mode: 'ephemeral',
    });
    expect(findById).not.toHaveBeenCalled();
  });

  // The REST API addresses a sandbox by its instance, with no conversation
  // behind it: the instance resolves exactly as a topic's binding would — as a
  // plain folder on its drive (T-14825).
  it('runs in an instance named directly, without a topic', async () => {
    await expect(resolve({ instanceId: INSTANCE_ID, topicId: undefined })).resolves.toEqual({
      claim: CLAIM,
      cwd: 'projects/atlas',
      drive: 'personal',
      mode: 'drive',
    });
    expect(findById).not.toHaveBeenCalled();
    expect(findInstanceById).toHaveBeenCalledWith(INSTANCE_ID);
  });

  it('falls back when a directly named instance is not the caller’s', async () => {
    findInstanceById.mockResolvedValue(undefined);

    await expect(resolve({ instanceId: INSTANCE_ID, topicId: undefined })).resolves.toEqual({
      claim: CLAIM,
      drive: 'personal',
      fallback: 'instanceUnavailable',
      mode: 'ephemeral',
    });
  });
});
