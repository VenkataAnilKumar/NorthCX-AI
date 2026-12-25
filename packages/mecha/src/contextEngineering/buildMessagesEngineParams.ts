import { PageAgentIdentifier } from '@northcx/builtin-tool-page-agent';
import type { MessagesEngineParams } from '@northcx/context-engine';
import { ModelProvider } from 'model-bank/modelProvider';

import type { ContextSnapshot } from './types';
import { createVariableGenerators } from './variableGenerators';

const definedOnly = <T extends Record<string, unknown>>(record: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(record).filter(([, value]) => value !== undefined),
  ) as Partial<T>;

const builtInProviders = new Set<string>(Object.values(ModelProvider));
const toolAnchoringProviders = new Set<string>([
  ModelProvider.OpenAI,
  ModelProvider.ChatGPT,
  ModelProvider.DeepSeek,
  ModelProvider.NorthCX,
]);

/**
 * Turn a {@link ContextSnapshot} into the parameters the messages engine runs
 * on. Pure: the same snapshot always yields the same parameters, so hosts
 * differ only in how they assemble the snapshot.
 */
export const buildMessagesEngineParams = (snapshot: ContextSnapshot): MessagesEngineParams => {
  const { agent, fileContext, model, run, step, tools, variables, world } = snapshot;

  const enabledToolIds = tools?.enabledToolIds;

  const timezone = world?.userTimezone;
  // The page agent's system role is only meaningful while a page is being
  // edited; hide it unless the run enabled the tool explicitly.
  const disabledToolIdentifiers =
    tools?.disabledToolIdentifiers ??
    (enabledToolIds?.includes(PageAgentIdentifier) ? undefined : [PageAgentIdentifier]);
  const withRuntimePrompt = world?.runtimePrompt !== 'none';

  return {
    // --- conversation + runtime flags ---
    additionalContexts: run.additionalContexts,
    contextReplay: run.contextReplay && {
      ...run.contextReplay,
      runtimeContext: withRuntimePrompt
        ? {
            ...run.contextReplay.runtimeContext,
            conversationMode: run.enableAgentMode === false ? 'chat' : 'agent',
            timezone: timezone ?? 'UTC',
          }
        : undefined,
    },
    enableAgentMode: run.enableAgentMode,
    enableExpertise: withRuntimePrompt && run.enableExpertise,
    ...(!withRuntimePrompt && { enableModelInfo: false, enableSentAt: false }),
    enableMcpAppContext: run.enableMcpAppContext,
    expertise: run.expertise,
    forceFinish: run.forceFinish,
    formatHistorySummary: run.formatHistorySummary,
    historySummary: run.historySummary,
    initialContext: run.initialContext,
    messages: run.messages,
    stepContext: run.stepContext,

    // --- agent definition ---
    agentDocumentChanges: agent.documentChanges,
    agentDocuments: agent.documents,
    agentIdentity: withRuntimePrompt ? agent.identity : undefined,
    enableHistoryCount: agent.enableHistoryCount,
    enableStaleToolResultTrim: agent.enableStaleToolResultTrim,
    historyCount: agent.historyCount,
    inputTemplate: agent.inputTemplate,
    knowledge: agent.knowledge,
    ...(agent.revokedDocumentReads?.length && { revokedDocumentReads: agent.revokedDocumentReads }),
    systemRole: agent.systemRole,

    // --- model ---
    capabilities: model.capabilities,
    model: model.model,
    modelDisplayName: model.displayName,
    modelKnowledgeCutoff: model.knowledgeCutoff,
    provider: model.provider,

    // --- tools + skills ---
    selectedSkills: tools?.selectedSkills,
    selectedTools: tools?.selectedTools,
    ...(withRuntimePrompt && tools?.skillChanges && { skillChanges: tools.skillChanges }),
    ...(withRuntimePrompt && tools?.sandboxChanges && { sandboxChanges: tools.sandboxChanges }),
    toolDiscoveryConfig: withRuntimePrompt ? tools?.toolDiscoveryConfig : undefined,
    toolsConfig: {
      // Custom provider IDs use the OpenAI-compatible runtime. Defer the final
      // decision until aliases, relays and the effective protocol are resolved.
      anchorActivatedTools:
        !!run.contextReplay ||
        toolAnchoringProviders.has(model.provider) ||
        !builtInProviders.has(model.provider),
      disabledToolIdentifiers,
      manifests: withRuntimePrompt ? tools?.manifests : [],
      tools: enabledToolIds,
    },
    ...(withRuntimePrompt &&
      tools?.enabledSkills?.length && { skillsConfig: { enabledSkills: tools.enabledSkills } }),

    // --- files + placeholders ---
    fileContext: fileContext ?? { enabled: true, includeFileUrl: true },
    variableGenerators: createVariableGenerators({
      model: model.model,
      provider: model.provider,
      timezone,
      variables,
    }),

    // --- world (frozen at creation) ---
    ...definedOnly({
      agentGroup: world?.group,
      botPlatformContext: world?.botPlatformContext,
      connectorOwnershipNote: world?.connectorOwnershipNote,
      discordContext: world?.discordContext,
      inlineVisuals: world?.inlineVisuals,
      projectInstructions: world?.projectInstructions,
      userMemory: withRuntimePrompt ? world?.userMemory : undefined,
    }),

    // --- step facts (gathered per step) ---
    ...definedOnly({
      ...(withRuntimePrompt && {
        agentAccountContext: step?.agentAccountContext,
        agentBuilderContext: step?.agentBuilderContext,
        agentManagementContext: step?.agentManagementContext,
        groupAgentBuilderContext: step?.groupAgentBuilderContext,
        workspaceContext: step?.workspaceContext,
      }),
      planTodo: step?.planTodo,
    }),
    ...(step?.topicReferences?.length && { topicReferences: step.topicReferences }),
    ...(step?.documentReferences?.length && { documentReferences: step.documentReferences }),
  };
};
