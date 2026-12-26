import { TRPCError } from '@trpc/server';
import debug from 'debug';
import { z } from 'zod';

import {
  requireWorkspaceRoleWhenScoped,
  wsCompatProcedure,
} from '@/business/server/trpc-middlewares/workspaceAuth';
import { AgentSkillModel } from '@/database/models/agentSkill';
import { FileModel } from '@/database/models/file';
import type { NorthCXDatabase } from '@/database/type';
import { router } from '@/libs/trpc/lambda';
import { serverDatabase } from '@/libs/trpc/lambda/middleware';
import { FileService } from '@/server/services/file';
import { redisService } from '@/server/services/redis';
import { createSandboxService } from '@/server/services/sandbox';
import { readSandboxCommandStatus } from '@/server/services/sandbox/commandStatus';
import {
  type EphemeralSandboxFilesResult,
  listEphemeralSandboxFiles,
} from '@/server/services/sandbox/ephemeralFiles';
import { preprocessLhCommand } from '@/server/services/toolExecution/preprocessLhCommand';

const log = debug('northcx-server:tools:sandbox');

const sandboxProcedure = wsCompatProcedure.use(serverDatabase).use(async ({ ctx, next }) =>
  next({
    ctx: {
      fileService: new FileService(ctx.serverDB, ctx.userId, ctx.workspaceId ?? undefined),
      workspaceId: ctx.workspaceId,
    },
  }),
);

// Sandbox runs and file exports have side effects, so workspace viewers
// (read-only) are refused; a personal account passes through.
const sandboxWriteProcedure = sandboxProcedure.use(requireWorkspaceRoleWhenScoped('member'));

const execInSandboxSchema = z.object({
  /**
   * `view` for a read of what the agent left — a file preview — rather than a
   * step of the agent's run. It does not prepare the sandbox for work, and a
   * view that finds the session recreated marks the agent's files as gone.
   */
  intent: z.enum(['agent', 'view']).optional(),
  params: z.record(z.string(), z.any()),
  toolName: z.string(),
  topicId: z.string(),
});

const exportAndUploadFileSchema = z.object({
  filename: z.string(),
  path: z.string(),
  topicId: z.string(),
});

export type ExecInSandboxInput = z.infer<typeof execInSandboxSchema>;
export type ExportAndUploadFileInput = z.infer<typeof exportAndUploadFileSchema>;

export interface CallToolResult {
  error?: {
    message: string;
    name?: string;
  };
  result: any;
  sessionExpiredAndRecreated?: boolean;
  success: boolean;
}

export interface ExportAndUploadFileResult {
  error?: {
    message: string;
  };
  fileId?: string;
  filename: string;
  mimeType?: string;
  size?: number;
  success: boolean;
  url?: string;
}

interface SandboxRouteContext {
  fileService: FileService;
  serverDB: NorthCXDatabase;
  userId: string;
  workspaceId?: string | null;
}

const openTopicSandbox = (
  ctx: SandboxRouteContext,
  topicId: string,
  activity: 'agent' | 'viewer' = 'agent',
) =>
  createSandboxService({
    activity,
    fileService: ctx.fileService,
    serverDB: ctx.serverDB,
    topicId,
    userId: ctx.userId,
  });

/** The archive links of the skills an `execScript` call runs with, by skill name. */
const resolveSkillZipUrls = async (
  ctx: SandboxRouteContext,
  activatedSkills: { name?: string }[],
): Promise<Record<string, string>> => {
  const workspaceId = ctx.workspaceId ?? undefined;
  const agentSkillModel = new AgentSkillModel(ctx.serverDB, ctx.userId, workspaceId);
  const fileModel = new FileModel(ctx.serverDB, ctx.userId, workspaceId);
  const urls: Record<string, string> = {};

  for (const { name } of activatedSkills) {
    if (!name) continue;

    const skill = await agentSkillModel.findByName(name);
    if (!skill?.zipFileHash) continue;

    const file = await fileModel.checkHash(skill.zipFileHash);
    if (!file.isExist || !file.url) continue;

    const url = await ctx.fileService.getFullFileUrl(file.url);
    if (url) urls[name] = url;
  }

  return urls;
};

export const sandboxRouter = router({
  execInSandbox: sandboxWriteProcedure
    .input(execInSandboxSchema)
    .mutation(async ({ ctx, input }): Promise<CallToolResult> => {
      const { intent, params, toolName, topicId } = input;
      log('execInSandbox: tool=%s, topicId=%s', toolName, topicId);

      try {
        let enhancedParams = params;

        // `lh` commands get the CLI and a token for the caller themselves:
        // `ctx.userId` comes from the session, never from the request. This
        // route is only reached by a signed-in client, so a share visitor can
        // only ever act as their own account here.
        if ((toolName === 'execScript' || toolName === 'runCommand') && params.command) {
          const lhResult = await preprocessLhCommand(
            params.command,
            ctx.userId,
            ctx.workspaceId ?? undefined,
          );

          if (lhResult.error) {
            return {
              error: { message: lhResult.error, name: 'AuthError' },
              result: null,
              success: false,
            };
          }

          if (lhResult.skipSkillLookup) enhancedParams = { ...params, command: lhResult.command };
        }

        if (toolName === 'execScript' && enhancedParams.activatedSkills?.length) {
          const skillZipUrls = await resolveSkillZipUrls(ctx, enhancedParams.activatedSkills);
          if (Object.keys(skillZipUrls).length > 0) {
            enhancedParams = { ...enhancedParams, skillZipUrls };
          }
        }

        return await openTopicSandbox(
          ctx,
          topicId,
          intent === 'view' ? 'viewer' : 'agent',
        ).callTool(toolName, enhancedParams);
      } catch (error) {
        log('execInSandbox error for %s: %O', toolName, error);
        if (error instanceof TRPCError) throw error;

        return {
          error: { message: (error as Error).message, name: (error as Error).name },
          result: null,
          success: false,
        };
      }
    }),

  /** Export a file from the conversation's sandbox into the person's files. */
  exportAndUploadFile: sandboxWriteProcedure
    .input(exportAndUploadFileSchema)
    .mutation(
      async ({ ctx, input: { filename, path, topicId } }): Promise<ExportAndUploadFileResult> =>
        openTopicSandbox(ctx, topicId).exportAndUploadFile(path, filename),
    ),

  getSandboxCommandStatus: sandboxProcedure
    .input(z.object({ commandId: z.string(), topicId: z.string() }))
    .mutation(({ ctx, input }) =>
      readSandboxCommandStatus(openTopicSandbox(ctx, input.topicId, 'viewer'), input.commandId),
    ),

  /**
   * The files in a conversation's temporary sandbox, for the Files panel — or
   * that the sandbox is gone. Read through the topic's own session, so the
   * tree is this conversation's and no other's.
   *
   * A listing runs a command in the sandbox — it can keep one alive or start
   * one — so it is gated like the other sandbox calls, even as a query.
   */
  listEphemeralSandboxFiles: sandboxWriteProcedure
    .input(z.object({ topicId: z.string().min(1) }))
    .query(async ({ ctx, input: { topicId } }): Promise<EphemeralSandboxFilesResult> => {
      const service = openTopicSandbox(ctx, topicId, 'viewer');

      return listEphemeralSandboxFiles({
        activity: await redisService.ephemeralSandbox.read(ctx.userId, topicId),
        callTool: (toolName, params) => service.callTool(toolName, params),
        topicId,
      }).catch((error: Error) => {
        log('listEphemeralSandboxFiles failed for topic %s: %O', topicId, error);
        throw new TRPCError({
          cause: error,
          code: 'INTERNAL_SERVER_ERROR',
          message: error.message,
        });
      });
    }),
});
