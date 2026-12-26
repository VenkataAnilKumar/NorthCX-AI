// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { sandboxRouter } from './sandbox';

const mocks = vi.hoisted(() => ({
  callTool: vi.fn(),
  checkHash: vi.fn(),
  createSandboxService: vi.fn(),
  exportAndUploadFile: vi.fn(),
  findSkillByName: vi.fn(),
  getFullFileUrl: vi.fn(),
  preprocessLhCommand: vi.fn(),
  readActivity: vi.fn(),
}));

vi.mock('@/libs/trpc/lambda/middleware', () => ({
  serverDatabase: (opts: any) => opts.next({ ctx: opts.ctx }),
}));
vi.mock('@/database/models/agentSkill', () => ({
  AgentSkillModel: class {
    findByName = mocks.findSkillByName;
  },
}));
vi.mock('@/database/models/file', () => ({
  FileModel: class {
    checkHash = mocks.checkHash;
  },
}));
vi.mock('@/server/services/file', () => ({
  FileService: class {
    getFullFileUrl = mocks.getFullFileUrl;
  },
}));
vi.mock('@/server/services/redis', () => ({
  redisService: { ephemeralSandbox: { read: mocks.readActivity } },
}));
vi.mock('@/server/services/sandbox', () => ({
  createSandboxService: mocks.createSandboxService,
}));
vi.mock('@/server/services/toolExecution/preprocessLhCommand', () => ({
  preprocessLhCommand: mocks.preprocessLhCommand,
}));

// The open-source role gate is a no-op; this stand-in refuses a caller marked
// as a viewer, so a test can see which procedures are behind the gate.
vi.mock('@/business/server/trpc-middlewares/workspaceAuth', async (importOriginal) => {
  const { TRPCError } = await import('@trpc/server');
  const { trpc } = await import('@/libs/trpc/lambda/init');
  return {
    ...(await importOriginal<object>()),
    requireWorkspaceRoleWhenScoped: () =>
      trpc.middleware(async (opts) => {
        if ((opts.ctx as { testRole?: string }).testRole === 'viewer')
          throw new TRPCError({ code: 'FORBIDDEN' });
        return opts.next();
      }),
  };
});

const caller = (ctx: Record<string, unknown> = {}) =>
  sandboxRouter.createCaller({ serverDB: {}, userId: 'user-1', ...ctx } as never);

const run = (
  input: { command?: string; [key: string]: unknown },
  toolName = 'runCommand',
  ctx?: Record<string, unknown>,
) => caller(ctx).execInSandbox({ params: input, toolName, topicId: 'topic-1' });

describe('sandboxRouter', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.createSandboxService.mockReturnValue({
      callTool: mocks.callTool,
      capabilities: { commandOutputPeek: true },
      exportAndUploadFile: mocks.exportAndUploadFile,
    });
    mocks.preprocessLhCommand.mockResolvedValue({ isLhCommand: false, skipSkillLookup: false });
    mocks.callTool.mockResolvedValue({ result: { ok: true }, success: true });
  });

  describe('execInSandbox', () => {
    it("runs the command in the conversation's own sandbox", async () => {
      await expect(run({ command: 'ls' })).resolves.toEqual({
        result: { ok: true },
        success: true,
      });

      expect(mocks.createSandboxService).toHaveBeenCalledWith(
        expect.objectContaining({ activity: 'agent', topicId: 'topic-1', userId: 'user-1' }),
      );
      expect(mocks.callTool).toHaveBeenCalledWith('runCommand', { command: 'ls' });
    });

    it('prepares a command of the command-line tool for the signed-in person and workspace', async () => {
      mocks.preprocessLhCommand.mockResolvedValue({
        command: 'prepared',
        isLhCommand: true,
        skipSkillLookup: true,
      });

      // A user id in the request is not the caller's identity.
      await run({ command: 'lh agent list', userId: 'someone-else' }, 'runCommand', {
        workspaceId: 'workspace-1',
      });

      expect(mocks.preprocessLhCommand).toHaveBeenCalledWith(
        'lh agent list',
        'user-1',
        'workspace-1',
      );
      expect(mocks.callTool).toHaveBeenCalledWith(
        'runCommand',
        expect.objectContaining({ command: 'prepared' }),
      );
    });

    it('does not run a command whose sign-in could not be prepared', async () => {
      mocks.preprocessLhCommand.mockResolvedValue({ error: 'no token', isLhCommand: true });

      await expect(run({ command: 'lh agent list' })).resolves.toEqual({
        error: { message: 'no token', name: 'AuthError' },
        result: null,
        success: false,
      });
      expect(mocks.callTool).not.toHaveBeenCalled();
    });

    it('sends the archives of the skills a script runs with', async () => {
      mocks.findSkillByName.mockImplementation(async (name: string) =>
        name === 'invoices' ? { zipFileHash: 'hash-1' } : undefined,
      );
      mocks.checkHash.mockResolvedValue({ isExist: true, url: 'skills/invoices.zip' });
      mocks.getFullFileUrl.mockResolvedValue('https://files.example/invoices.zip');

      await run(
        { activatedSkills: [{ name: 'invoices' }, { name: 'unknown' }], command: 'python run.py' },
        'execScript',
      );

      expect(mocks.callTool).toHaveBeenCalledWith(
        'execScript',
        expect.objectContaining({
          skillZipUrls: { invoices: 'https://files.example/invoices.zip' },
        }),
      );
    });

    it('returns a failed call as a result the agent can read', async () => {
      mocks.callTool.mockRejectedValue(new Error('sandbox unreachable'));

      await expect(run({ command: 'ls' })).resolves.toEqual({
        error: { message: 'sandbox unreachable', name: 'Error' },
        result: null,
        success: false,
      });
    });
  });

  it('exports a file from the session the commands run in', async () => {
    const exported = { fileId: 'file-1', filename: 'report.csv', success: true };
    mocks.exportAndUploadFile.mockResolvedValue(exported);

    await expect(
      caller().exportAndUploadFile({
        filename: 'report.csv',
        path: '/workspace/report.csv',
        topicId: 'topic-1',
      }),
    ).resolves.toEqual(exported);
    expect(mocks.createSandboxService).toHaveBeenCalledWith(
      expect.objectContaining({ activity: 'agent', topicId: 'topic-1' }),
    );
    expect(mocks.exportAndUploadFile).toHaveBeenCalledWith('/workspace/report.csv', 'report.csv');
  });

  it("reads a command's state without counting as the agent's work", async () => {
    mocks.callTool.mockResolvedValue({
      result: null,
      sessionExpiredAndRecreated: true,
      success: true,
    });

    await expect(
      caller().getSandboxCommandStatus({ commandId: 'cmd-1', topicId: 'topic-1' }),
    ).resolves.toEqual({ observation: { notFound: true, running: false }, status: 'ok' });
    expect(mocks.callTool).toHaveBeenCalledWith('getCommandOutput', { commandId: 'cmd-1' });
    expect(mocks.createSandboxService).toHaveBeenCalledWith(
      expect.objectContaining({ activity: 'viewer' }),
    );
  });

  describe('listEphemeralSandboxFiles', () => {
    it("lists the conversation's own session", async () => {
      mocks.readActivity.mockResolvedValue({ activeAt: Date.now() });
      mocks.callTool.mockResolvedValue({
        result: { stdout: '__NORTHCX_SANDBOX_ROOT__\t/workspace\nf\tnotes.md\n' },
        success: true,
      });

      await expect(caller().listEphemeralSandboxFiles({ topicId: 'topic-1' })).resolves.toEqual({
        entries: [{ isDirectory: false, name: 'notes.md', path: 'notes.md' }],
        root: '/workspace',
        status: 'ready',
        truncated: false,
      });
      expect(mocks.readActivity).toHaveBeenCalledWith('user-1', 'topic-1');
      expect(mocks.createSandboxService).toHaveBeenCalledWith(
        expect.objectContaining({ activity: 'viewer', topicId: 'topic-1', userId: 'user-1' }),
      );
    });

    it('reports a listing that failed as a server error with its message', async () => {
      mocks.readActivity.mockRejectedValue(new Error('redis unavailable'));

      await expect(
        caller().listEphemeralSandboxFiles({ topicId: 'topic-1' }),
      ).rejects.toMatchObject({ code: 'INTERNAL_SERVER_ERROR' });
    });
  });

  it('refuses a read-only workspace viewer everything that runs in the sandbox', async () => {
    const viewer = caller({ testRole: 'viewer', workspaceId: 'workspace-1' });

    await expect(
      viewer.execInSandbox({ params: {}, toolName: 'runCommand', topicId: 'topic-1' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(
      viewer.exportAndUploadFile({ filename: 'a', path: '/a', topicId: 'topic-1' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(viewer.listEphemeralSandboxFiles({ topicId: 'topic-1' })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    expect(mocks.createSandboxService).not.toHaveBeenCalled();
  });
});
