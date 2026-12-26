import {
  AgentBuilderIdentifier,
  type GetAvailableModelsParams,
  type InstallPluginParams,
  normalizeUpdateConfigParams,
  type UpdateAgentConfigParams,
  type UpdatePromptParams,
} from '@northcx/builtin-tool-agent-builder';
import { isOnDemandBuiltinTool } from '@northcx/builtin-tools';
import { BRANDING_PROVIDER } from '@northcx/business-const';
import { legacyBuiltinSkillIds } from '@northcx/mecha/builtinSkillGate';
import { modelsResultsPrompt } from '@northcx/prompts';
import { parsePluginEntry, setBuiltinPluginMode, upsertConnectorEnabled } from '@northcx/types';

import { getHiddenBuiltinModelsForUser } from '@/business/server/aiProvider';
import { AgentModel } from '@/database/models/agent';
import { ConnectorModel } from '@/database/models/connector';
import { PluginModel } from '@/database/models/plugin';
import { AiInfraRepos } from '@/database/repositories/aiInfra';
import { getResourceConfigAccess } from '@/server/routers/lambda/_helpers/resourceConfigGuard';
import { AgentService } from '@/server/services/agent';
import { filterHiddenProviderModels } from '@/utils/aiProvider';

import { type ToolExecutionContext, type ToolExecutionResult } from '../types';
import { resolvePluginIdentifier, unresolvablePluginResult } from './pluginResolution';
import { type ServerRuntimeRegistration } from './types';

const MAX_MODELS = 20;

const handleError = (error: unknown, message: string): ToolExecutionResult => {
  const err = error as Error;
  return { content: `${message}: ${err.message}`, success: false };
};

/**
 * The builder run is owned by the builtin builder agent, so `ctx.agentId` is the
 * builder itself — never the agent the user is editing. Without an explicit
 * editing target the write must fail loudly: falling back to `ctx.agentId`
 * silently rewrote the builder's own row while reporting success.
 */
const noEditingTargetResult: ToolExecutionResult = {
  content:
    'No agent is being edited in this conversation, so nothing was changed. Ask the user to open the target agent and use the Agent Builder panel there.',
  error: { message: 'Missing editing target agent', type: 'NoEditingTarget' },
  success: false,
};

export const agentBuilderRuntime: ServerRuntimeRegistration = {
  factory: (context: ToolExecutionContext) => {
    if (!context.userId || !context.serverDB) {
      throw new Error('userId and serverDB are required for Agent Builder execution');
    }
    const userId = context.userId;

    const agentModel = new AgentModel(context.serverDB, userId, context.workspaceId);
    const agentService = new AgentService(context.serverDB, userId, context.workspaceId);
    const pluginModel = new PluginModel(context.serverDB, userId, context.workspaceId);
    const connectorModel = new ConnectorModel(context.serverDB, userId, context.workspaceId);
    const aiInfraRepos = new AiInfraRepos(context.serverDB, userId, {}, context.workspaceId);
    /**
     * The editing target comes from the conversation, so writes check it the
     * same way the agent settings page does: only members who may edit the
     * agent change its prompt, tools or profile. Outside a workspace it passes.
     */
    const checkEditable = async (agentId: string): Promise<ToolExecutionResult | undefined> => {
      let access: Awaited<ReturnType<typeof getResourceConfigAccess>>;
      try {
        access = await getResourceConfigAccess(
          { db: context.serverDB!, userId, workspaceId: context.workspaceId },
          'agent',
          agentId,
        );
      } catch (error) {
        return handleError(error, 'Failed to check agent permissions');
      }
      if (access === 'full') return undefined;
      if (access === 'none') return { content: `Agent "${agentId}" not found.`, success: false };
      const message = `No permission to edit agent "${agentId}".`;
      return { content: message, error: { message, type: 'Forbidden' }, success: false };
    };

    return {
      getAvailableModels: async (
        params: GetAvailableModelsParams,
      ): Promise<ToolExecutionResult> => {
        try {
          const [allProviders, hiddenBuiltinModels] = await Promise.all([
            aiInfraRepos.getAiProviderList(),
            getHiddenBuiltinModelsForUser(userId),
          ]);
          /**
           * An unresolved access policy must not be interpreted as an empty blocklist.
           * Keep the model tool empty until the user-scoped policy can be loaded.
           */
          const enabledProviders =
            hiddenBuiltinModels === undefined ? [] : allProviders.filter((p) => p.enabled);

          // NorthCX provider first, then by sort order
          enabledProviders.sort((a, b) => {
            if (a.id === BRANDING_PROVIDER) return -1;
            if (b.id === BRANDING_PROVIDER) return 1;
            return (a.sort ?? 999) - (b.sort ?? 999);
          });

          // Apply optional provider filter
          const filteredProviders = params.providerId
            ? enabledProviders.filter((p) => p.id === params.providerId)
            : enabledProviders;

          const providerResults: Array<{
            id: string;
            models: Array<{
              abilities?: {
                files?: boolean;
                functionCall?: boolean;
                reasoning?: boolean;
                vision?: boolean;
              };
              description?: string;
              id: string;
              name: string;
            }>;
            name: string;
          }> = [];

          let totalModels = 0;

          for (const provider of filteredProviders) {
            if (totalModels >= MAX_MODELS) break;

            const enabledChatModels = await aiInfraRepos.getAiProviderModelList(provider.id, {
              enabled: true,
              type: 'chat',
            });
            const visibleChatModels = filterHiddenProviderModels(
              enabledChatModels,
              provider.id,
              hiddenBuiltinModels,
            );

            const remaining = MAX_MODELS - totalModels;
            const sliced = visibleChatModels.slice(0, remaining);

            if (sliced.length === 0) continue;

            providerResults.push({
              id: provider.id,
              models: sliced.map((m) => ({
                abilities: (m.abilities as any) ?? undefined,
                id: m.id,
                name: m.displayName || m.id,
              })),
              name: provider.name || provider.id,
            });

            totalModels += sliced.length;
          }

          const xmlContent = modelsResultsPrompt(providerResults);
          const summary = `Found ${providerResults.length} enabled provider(s) with ${totalModels} model(s).\n\n${xmlContent}`;

          return {
            content: summary,
            state: { providers: providerResults },
            success: true,
          };
        } catch (error) {
          return handleError(error, 'Failed to get available models');
        }
      },

      updateConfig: async (
        params: UpdateAgentConfigParams,
        ctx: ToolExecutionContext,
      ): Promise<ToolExecutionResult> => {
        const agentId = ctx.editingAgentId;
        if (!agentId) return noEditingTargetResult;
        const notEditable = await checkEditable(agentId);
        if (notEditable) return notEditable;

        try {
          const agent = await agentModel.getAgentConfigById(agentId);
          if (!agent) {
            return { content: `Agent "${agentId}" not found.`, success: false };
          }

          const { config: rawConfig, meta: rawMeta } = normalizeUpdateConfigParams(params);

          let finalConfig = rawConfig ? { ...rawConfig } : {};
          const updatedParts: string[] = [];

          if (params.togglePlugin) {
            const { pluginId, enabled } = params.togglePlugin;
            const existing = agent.plugins?.find(
              (entry) => parsePluginEntry(entry).identifier === pluginId,
            );
            const isEnabled = existing ? parsePluginEntry(existing).mode !== 'disabled' : false;
            const shouldEnable = enabled !== undefined ? enabled : !isEnabled;

            // Enabling writes an opt-in entry; an id that resolves to no
            // loadable tool would be reported as enabled yet never load.
            // Checked before any write so a rejected call changes nothing.
            // Disabling stays unvalidated so stale entries can always be turned off.
            if (shouldEnable) {
              const resolution = await resolvePluginIdentifier(
                pluginId,
                { connectorModel, pluginModel },
                { agentId },
              );
              if (resolution.status !== 'loadable')
                return unresolvablePluginResult(pluginId, resolution);
            }

            const newPlugins =
              isOnDemandBuiltinTool(pluginId) || legacyBuiltinSkillIds.includes(pluginId)
                ? setBuiltinPluginMode(
                    agent.plugins ?? undefined,
                    pluginId,
                    shouldEnable ? 'auto' : 'disabled',
                  )
                : upsertConnectorEnabled(agent.plugins ?? undefined, pluginId, shouldEnable);

            finalConfig = { ...finalConfig, plugins: newPlugins };
            updatedParts.push(`plugin ${pluginId} ${shouldEnable ? 'enabled' : 'disabled'}`);
          }

          if ('systemRole' in finalConfig && !('editorData' in finalConfig)) {
            finalConfig = { ...finalConfig, editorData: null };
          }

          if (Object.keys(finalConfig).length > 0) {
            await agentService.updateAgentConfig(agentId, finalConfig);
            const nonPluginFields = Object.keys(finalConfig).filter((f) => f !== 'plugins');
            if (nonPluginFields.length > 0) {
              updatedParts.push(`config fields: ${nonPluginFields.join(', ')}`);
            }
          }

          if (rawMeta && Object.keys(rawMeta).length > 0) {
            await agentModel.update(agentId, rawMeta as Record<string, unknown>);
            updatedParts.push(`meta fields: ${Object.keys(rawMeta).join(', ')}`);
          }

          if (updatedParts.length === 0) {
            return {
              content: 'No fields to update.',
              state: { agentId, success: true },
              success: true,
            };
          }

          return {
            content: `Successfully updated agent. Updated ${updatedParts.join('; ')}`,
            state: { agentId, success: true },
            success: true,
          };
        } catch (error) {
          return handleError(error, 'Failed to update agent config');
        }
      },

      updatePrompt: async (
        params: UpdatePromptParams,
        ctx: ToolExecutionContext,
      ): Promise<ToolExecutionResult> => {
        const agentId = ctx.editingAgentId;
        if (!agentId) return noEditingTargetResult;
        const notEditable = await checkEditable(agentId);
        if (notEditable) return notEditable;

        try {
          // Existence guard: a Drizzle UPDATE on a missing/foreign agent row is a
          // silent 0-row no-op, so the prompt write would "succeed" without
          // persisting anything. updateConfig already fails loudly; align it.
          // Lightweight existsById probe — getAgentConfigById would needlessly
          // enrich the row with knowledge associations just to test existence.
          const exists = await agentModel.existsById(agentId);
          if (!exists) {
            return { content: `Agent "${agentId}" not found.`, success: false };
          }

          await agentModel.update(agentId, {
            editorData: null,
            systemRole: params.prompt,
          } as Record<string, unknown>);

          return {
            content: params.prompt
              ? `Successfully updated system prompt (${params.prompt.length} characters)`
              : 'Successfully cleared system prompt',
            state: { agentId, newPrompt: params.prompt, success: true },
            success: true,
          };
        } catch (error) {
          return handleError(error, 'Failed to update prompt');
        }
      },

      installPlugin: async (
        params: InstallPluginParams,
        ctx: ToolExecutionContext,
      ): Promise<ToolExecutionResult> => {
        const agentId = ctx.editingAgentId;
        if (!agentId) return noEditingTargetResult;
        const notEditable = await checkEditable(agentId);
        if (notEditable) return notEditable;

        const { identifier } = params;

        try {
          const agent = await agentModel.getAgentConfigById(agentId);
          if (!agent) return { content: `Agent "${agentId}" not found.`, success: false };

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
            content: `Successfully enabled "${identifier}" for agent "${agentId}".`,
            state: { agentId, installed: true, pluginId: identifier, success: true },
            success: true,
          };
        } catch (error) {
          return handleError(error, 'Failed to install plugin');
        }
      },
    };
  },
  identifier: AgentBuilderIdentifier,
};
