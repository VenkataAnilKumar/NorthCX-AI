import {
  AgentManagementIdentifier,
  type CallAgentParams,
  type CreateAgentParams,
  type DeleteAgentParams,
  type DuplicateAgentParams,
  type GetAgentDetailParams,
  type InstallPluginParams,
  type SearchAgentParams,
  type UpdateAgentParams,
  type UpdatePromptParams,
} from '@northcx/builtin-tool-agent-management';
import { buildBackgroundSubAgentReceipt } from '@northcx/builtin-tool-northcx-agent';
import { isOnDemandBuiltinTool } from '@northcx/builtin-tools';
import { isHeterogeneousAgentModelId } from '@northcx/const';
import { searchAgentsResultsPrompt } from '@northcx/prompts';
import { parsePluginEntry, setBuiltinPluginMode, upsertConnectorEnabled } from '@northcx/types';

import { serverDBEnv } from '@/config/db';
import { AgentModel } from '@/database/models/agent';
import { ConnectorModel } from '@/database/models/connector';
import { PluginModel } from '@/database/models/plugin';
import { getResourceConfigAccess } from '@/server/routers/lambda/_helpers/resourceConfigGuard';
import { AgentService } from '@/server/services/agent';
import { FileService } from '@/server/services/file';
import { canPerformResourceAction, getResourceMeta } from '@/server/services/resourcePermission';

import { type ToolExecutionContext, type ToolExecutionResult } from '../types';
import { startBackgroundSubAgent } from './backgroundSubAgent';
import { resolvePluginIdentifier, unresolvablePluginResult } from './pluginResolution';
import { type ServerRuntimeRegistration } from './types';

const handleError = (error: unknown, message: string): ToolExecutionResult => {
  const err = error as Error;
  return { content: `${message}: ${err.message}`, success: false };
};

const noPermissionResult = (action: string, agentId: string): ToolExecutionResult => {
  const message = `No permission to ${action} agent "${agentId}".`;
  return { content: message, error: { message, type: 'Forbidden' }, success: false };
};

/** Max results per searchAgent call (mirrored in the tool manifest: "max: 20") */
const MAX_SEARCH_AGENT_LIMIT = 20;

export const agentManagementRuntime: ServerRuntimeRegistration = {
  factory: (context) => {
    if (!context.userId || !context.serverDB) {
      throw new Error('userId and serverDB are required for Agent Management execution');
    }

    const agentModel = new AgentModel(context.serverDB, context.userId, context.workspaceId);
    const agentService = new AgentService(context.serverDB, context.userId, context.workspaceId);
    const pluginModel = new PluginModel(context.serverDB, context.userId, context.workspaceId);
    const connectorModel = new ConnectorModel(
      context.serverDB,
      context.userId,
      context.workspaceId,
    );
    /**
     * Prompts, tools and other config are edit-level, the same as the agent
     * settings page: `full` for members who may edit the agent, `profile` for
     * those who may only use or view it. Outside a workspace it is `full`.
     */
    const getConfigAccess = (agentId: string) =>
      getResourceConfigAccess(
        { db: context.serverDB!, userId: context.userId!, workspaceId: context.workspaceId },
        'agent',
        agentId,
      );

    /**
     * Same rule as deleting an agent from the agent list: its creator or the
     * workspace owner. `undefined` when the agent is not in this workspace.
     */
    const canDeleteAgent = async (agentId: string): Promise<boolean | undefined> => {
      if (!context.workspaceId) return true;
      const meta = await getResourceMeta(context.serverDB!, 'agent', agentId);
      if (!meta || meta.workspaceId !== context.workspaceId) return undefined;
      return canPerformResourceAction({
        action: 'delete',
        db: context.serverDB!,
        meta,
        resourceId: agentId,
        resourceType: 'agent',
        userId: context.userId!,
        workspaceId: context.workspaceId,
      });
    };

    return {
      callAgent: async (
        params: CallAgentParams,
        ctx: ToolExecutionContext,
      ): Promise<ToolExecutionResult> => {
        const { agentId, instruction } = params;

        if (ctx.isSubAgent) {
          return {
            content: 'Agent calls cannot be triggered from within another sub-agent.',
            error: {
              code: 'NESTED_AGENT_CALL_NOT_ALLOWED',
              message: 'Agent calls cannot be triggered from within another sub-agent.',
            },
            success: false,
          };
        }

        if (!ctx.subAgent) {
          return {
            content: 'Agent execution is not available in this runtime.',
            error: { code: 'AGENT_CALL_UNAVAILABLE' },
            success: false,
          };
        }

        if (!instruction || typeof instruction !== 'string') {
          return {
            content: 'instruction is required.',
            error: { code: 'INVALID_ARGUMENTS', message: 'instruction is required.' },
            success: false,
          };
        }

        const background = params.runInBackground === true;

        // The target's name titles its thread and, for a background call, is who
        // the reply is delivered as.
        const targetTitle = (await agentModel.getAgentConfigById(agentId))?.title;

        const runner = ctx.subAgent;
        const startRun = () =>
          runner.run({
            agentId,
            background,
            description: targetTitle || `Call agent ${agentId}`,
            instruction,
            timeout: 1_800_000,
          });

        let runResult: Awaited<ReturnType<typeof startRun>>;
        if (background) {
          const outcome = await startBackgroundSubAgent({
            db: context.serverDB!,
            groupId: ctx.groupId,
            retryHint: 'Call callAgent again without runInBackground to wait for the reply.',
            start: startRun,
            threadId: ctx.threadId,
            topicId: ctx.topicId,
            userId: context.userId!,
            workspaceId: context.workspaceId,
          });
          if ('refusal' in outcome) {
            return {
              content: outcome.refusal.message,
              error: { code: outcome.refusal.code, message: outcome.refusal.message },
              success: false,
            };
          }
          runResult = outcome.result;
        } else {
          runResult = await startRun();
        }
        const { started, error, subOperationId, threadId, toolMessageId } = runResult;

        if (!started) {
          const detail = error ? `: ${error}` : '.';
          const message = `Agent "${agentId}" failed to start${detail}`;
          return {
            content: message,
            error: { code: 'AGENT_CALL_START_FAILED', message },
            success: false,
          };
        }

        // Detached: the receipt is the whole tool result; the reply arrives later
        // as a message from the target. It goes into the runner's placeholder,
        // which anchors the thread.
        if (background) {
          return { content: buildBackgroundSubAgentReceipt(), success: true, toolMessageId };
        }

        return {
          content: '',
          deferred: true,
          state: {
            status: 'pending',
            subOperationId,
            targetAgentId: agentId,
            threadId,
          },
          success: true,
        };
      },

      createAgent: async (params: CreateAgentParams): Promise<ToolExecutionResult> => {
        try {
          // Guard against LLM double-encoding: if array fields are JSON strings, parse them.
          const parseArrayParam = (v: any): string[] | undefined => {
            if (typeof v === 'string') {
              try {
                return JSON.parse(v);
              } catch {
                return undefined;
              }
            }
            return v;
          };

          const agent = await agentModel.create({
            // Picks an online device every run, like every new agent
            // (`AgentService.createAgent`); heterogeneous agents keep their runtime.
            ...(isHeterogeneousAgentModelId(params.model ?? '')
              ? {}
              : { agencyConfig: { executionTarget: 'auto' as const } }),
            avatar: params.avatar,
            description: params.description,
            model: params.model,
            openingMessage: params.openingMessage,
            openingQuestions: parseArrayParam(params.openingQuestions),
            plugins: parseArrayParam(params.plugins),
            provider: params.provider,
            systemRole: params.systemRole,
            tags: parseArrayParam(params.tags),
            title: params.title,
          });

          return {
            content: `Successfully created agent "${params.title}" with ID: ${agent.id}`,
            state: { agentId: agent.id, success: true },
            success: true,
          };
        } catch (error) {
          return handleError(error, 'Failed to create agent');
        }
      },

      deleteAgent: async (params: DeleteAgentParams): Promise<ToolExecutionResult> => {
        try {
          const canDelete = await canDeleteAgent(params.agentId);
          if (canDelete === undefined) {
            return { content: `Agent "${params.agentId}" not found.`, success: false };
          }
          if (!canDelete) return noPermissionResult('delete', params.agentId);
          const { releasedFiles } = await agentModel.delete(params.agentId, {
            removeGlobalFile: serverDBEnv.REMOVE_GLOBAL_FILE,
          });
          if (releasedFiles.length > 0) {
            await new FileService(
              context.serverDB!,
              context.userId!,
              context.workspaceId,
            ).deleteFiles(releasedFiles.map((file) => file.url));
          }
          return {
            content: `Successfully deleted agent ${params.agentId}`,
            state: { agentId: params.agentId, success: true },
            success: true,
          };
        } catch (error) {
          return handleError(error, 'Failed to delete agent');
        }
      },

      duplicateAgent: async (params: DuplicateAgentParams): Promise<ToolExecutionResult> => {
        try {
          const result = await agentModel.duplicate(params.agentId, params.newTitle);
          if (!result) {
            return { content: `Agent "${params.agentId}" not found.`, success: false };
          }
          return {
            content: `Successfully duplicated agent. New agent ID: ${result.agentId}${params.newTitle ? ` with title "${params.newTitle}"` : ''}`,
            state: { newAgentId: result.agentId, sourceAgentId: params.agentId, success: true },
            success: true,
          };
        } catch (error) {
          return handleError(error, 'Failed to duplicate agent');
        }
      },

      getAgentDetail: async (params: GetAgentDetailParams): Promise<ToolExecutionResult> => {
        try {
          const agent = await agentModel.getAgentConfigById(params.agentId);
          const access = agent ? await getConfigAccess(params.agentId) : 'none';

          if (!agent || access === 'none') {
            return { content: `Agent "${params.agentId}" not found.`, success: false };
          }

          // Normalize to identifier strings (annotated with mode when not
          // pinned) — `agent.plugins` is the raw AgentPluginEntry[] (string |
          // {identifier, mode}), but both the LLM-facing summary and the
          // GetAgentDetailState.config.plugins contract expect string[].
          // Passing object-shaped entries through to the client would break
          // GetAgentDetailRender's <Tag key={plugin}>{plugin}</Tag>.
          const pluginSummaries = agent.plugins?.map((entry) => {
            const { identifier, mode } = parsePluginEntry(entry);
            return mode === 'pinned' ? identifier : `${identifier} (${mode})`;
          });

          // Members who may only use or view the agent see its profile, not its
          // prompt or tools.
          const canReadConfig = access === 'full';
          const detail = {
            config: {
              model: agent.model,
              openingMessage: agent.openingMessage,
              openingQuestions: agent.openingQuestions,
              plugins: canReadConfig ? pluginSummaries : undefined,
              provider: agent.provider,
              systemRole: canReadConfig ? agent.systemRole : undefined,
            },
            meta: {
              avatar: agent.avatar,
              backgroundColor: agent.backgroundColor,
              description: agent.description,
              tags: agent.tags,
              title: agent.title,
            },
          };

          const parts: string[] = [];
          if (detail.meta.title) parts.push(`**${detail.meta.title}**`);
          if (detail.meta.description) parts.push(detail.meta.description);
          if (detail.config.model)
            parts.push(`Model: ${detail.config.provider || ''}/${detail.config.model}`);
          if (detail.config.plugins?.length) {
            parts.push(`Plugins: ${detail.config.plugins.join(', ')}`);
          }
          if (detail.config.systemRole) parts.push(`System Prompt: ${detail.config.systemRole}`);

          return {
            content: parts.length > 0 ? parts.join('\n') : `Agent "${params.agentId}" found.`,
            state: { agentId: params.agentId, ...detail, success: true },
            success: true,
          };
        } catch (error) {
          return handleError(error, 'Failed to get agent detail');
        }
      },

      installPlugin: async (params: InstallPluginParams): Promise<ToolExecutionResult> => {
        try {
          const { agentId, identifier } = params;
          const agent = await agentModel.getAgentConfigById(agentId);
          if (!agent) {
            return { content: `Agent "${agentId}" not found.`, success: false };
          }
          if ((await getConfigAccess(agentId)) !== 'full') {
            return noPermissionResult('edit', agentId);
          }

          // Pin only an id the runtime can load: a builtin, a connector, or an
          // installed plugin whose manifest lists its APIs.
          const resolution = await resolvePluginIdentifier(
            identifier,
            { connectorModel, pluginModel },
            { agentId },
          );
          if (resolution.status !== 'loadable')
            return unresolvablePluginResult(identifier, resolution);

          const existing = agent.plugins?.find(
            (entry) => parsePluginEntry(entry).identifier === identifier,
          );
          const needsBuiltinOverride =
            isOnDemandBuiltinTool(identifier) &&
            (!existing || typeof existing === 'string' || !existing.builtinOverride);
          if (!existing || parsePluginEntry(existing).mode === 'disabled' || needsBuiltinOverride) {
            await agentModel.updateConfig(agentId, {
              plugins: (isOnDemandBuiltinTool(identifier)
                ? setBuiltinPluginMode(agent.plugins ?? undefined, identifier, 'auto')
                : upsertConnectorEnabled(
                    agent.plugins ?? undefined,
                    identifier,
                    true,
                  )) as unknown as string[],
            });
          }

          return {
            content: `Successfully enabled plugin "${identifier}" for agent "${agentId}".`,
            state: { installed: true, pluginId: identifier, success: true },
            success: true,
          };
        } catch (error) {
          return handleError(error, 'Failed to install plugin');
        }
      },

      searchAgent: async (params: SearchAgentParams): Promise<ToolExecutionResult> => {
        try {
          const limit = Math.min(params.limit || 10, MAX_SEARCH_AGENT_LIMIT);
          const offset = Math.max(params.offset || 0, 0);

          // This is the CRUD surface: every id it returns can be forwarded to
          // `deleteAgent` / `updateAgent`. The inbox is product-owned and must
          // not be deletable (see `AgentModel.delete`), so keep it out of the
          // management search instead of letting a delete proposal reach it.
          const [agents, totalCount] = await Promise.all([
            agentModel.queryAgents({
              includeInbox: false,
              keyword: params.keyword,
              limit,
              offset,
            }),
            agentModel.countAgents({ includeInbox: false, keyword: params.keyword }),
          ]);
          const hasMore = offset + agents.length < totalCount;

          const content = searchAgentsResultsPrompt({
            agents: agents.map((a) => ({
              description: a.description ?? undefined,
              heteroType: a.heteroType,
              id: a.id,
              title: a.title ?? undefined,
            })),
            hasMore,
            maxLimit: MAX_SEARCH_AGENT_LIMIT,
            offset,
            requestedLimit: params.limit,
            userTotal: totalCount,
          });

          return {
            content,
            state: {
              agents,
              hasMore,
              keyword: params.keyword,
              offset,
              totalCount,
            },
            success: true,
          };
        } catch (error) {
          return handleError(error, 'Failed to search agents');
        }
      },

      updateAgent: async (params: UpdateAgentParams): Promise<ToolExecutionResult> => {
        try {
          const { agentId } = params;
          let { config, meta } = params;

          // Existence guard: a Drizzle UPDATE on a missing/foreign agent row is a
          // silent 0-row no-op, so writes would "succeed" without persisting
          // anything. Fail loudly like the config path already does. Uses the
          // lightweight existsById probe instead of getAgentConfigById, which
          // needlessly enriches the row with knowledge associations just to
          // test existence.
          const exists = await agentModel.existsById(agentId);
          if (!exists) {
            return { content: `Agent "${agentId}" not found.`, success: false };
          }
          if ((await getConfigAccess(agentId)) !== 'full') {
            return noPermissionResult('edit', agentId);
          }

          // Guard against LLM double-encoding: parse strings if needed
          if (typeof config === 'string') {
            try {
              config = JSON.parse(config as string);
            } catch {
              config = undefined;
            }
          }
          if (typeof meta === 'string') {
            try {
              meta = JSON.parse(meta as string);
            } catch {
              meta = undefined;
            }
          }

          const updatedParts: string[] = [];

          if (config && Object.keys(config).length > 0) {
            await agentService.updateAgentConfig(agentId, config);
            updatedParts.push(`config: ${Object.keys(config).join(', ')}`);
          }

          if (meta && Object.keys(meta).length > 0) {
            await agentModel.update(agentId, meta as Record<string, unknown>);
            updatedParts.push(`meta: ${Object.keys(meta).join(', ')}`);
          }

          if (updatedParts.length === 0) {
            return { content: 'No fields to update.', state: { success: true }, success: true };
          }

          return {
            content: `Successfully updated agent. Updated ${updatedParts.join('; ')}`,
            state: { agentId, success: true },
            success: true,
          };
        } catch (error) {
          return handleError(error, 'Failed to update agent');
        }
      },

      updatePrompt: async (params: UpdatePromptParams): Promise<ToolExecutionResult> => {
        try {
          const { agentId, prompt } = params;

          // Existence guard: same 0-row silent no-op hazard as updateAgent.
          // Lightweight existsById probe (see updateAgent note).
          const exists = await agentModel.existsById(agentId);
          if (!exists) {
            return { content: `Agent "${agentId}" not found.`, success: false };
          }
          if ((await getConfigAccess(agentId)) !== 'full') {
            return noPermissionResult('edit', agentId);
          }

          await agentModel.update(agentId, { editorData: null, systemRole: prompt } as Record<
            string,
            unknown
          >);

          return {
            content: prompt
              ? `Successfully updated system prompt (${prompt.length} characters)`
              : 'Successfully cleared system prompt',
            state: { newPrompt: prompt, success: true },
            success: true,
          };
        } catch (error) {
          return handleError(error, 'Failed to update prompt');
        }
      },
    };
  },
  identifier: AgentManagementIdentifier,
};
