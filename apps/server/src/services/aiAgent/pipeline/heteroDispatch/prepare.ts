import { LOADING_FLAT } from '@northcx/const';
import {
  appendAttachedFilesToPrompt,
  buildHeterogeneousSystemPrompt,
  CLAUDE_CODE_ENTRYPOINT_ENV,
  collectHeteroAttachedFiles,
  isLocalHeterogeneousType,
  isLocalRuntimeHeterogeneousType,
  resolveClaudeCodeEntrypoint,
  shareVisitorContextPrompt,
  usesHeterogeneousAgentSystemRole,
} from '@northcx/heterogeneous-agents';
import {
  CHANNEL_CLI_INSTRUCTIONS,
  formatContextSelections,
  formatPageSelections,
  formatSentAtTag,
} from '@northcx/prompts';
import {
  applyTopicModelToHeterogeneousProvider,
  buildHeteroExecArgs,
  RequestTrigger,
} from '@northcx/types';
import debug from 'debug';
import pMap from 'p-map';

import { isChannelEnabled } from '@/business/server/channel/featureGate';
import { signHeteroOperationJWT } from '@/libs/trpc/utils/internalJwt';
import { FileService } from '@/server/services/file';
import { resolveInlineImages } from '@/server/services/file/inlineImages';
import { HeterogeneousAgentService } from '@/server/services/heterogeneousAgent';
import { expectPermissionModeReport } from '@/server/services/heterogeneousAgent/permissionModeReport';
import type { ConversationHistoryEntry } from '@/server/services/heterogeneousAgent/remoteDeviceHeteroContext';
import type { UnansweredUserTurn } from '@/server/services/heterogeneousAgent/unansweredUserTurns';
import { collectUnansweredUserTurns } from '@/server/services/heterogeneousAgent/unansweredUserTurns';

import type { ExecRunContext } from '../../types';
import { heteroOperationCapabilities } from '../heteroOperationCapabilities';
import { traceHeteroStage } from '../sendTracing';
import { buildViewedTaskContextPrompt, joinSystemContext } from '../viewedTaskContext';
import { planHeteroCallerTools } from './callerTools';
import { resolveDispatchCollaborationMode } from './codexCollaboration';
import { buildHeteroExpertiseContext } from './expertiseContext';
import { resolveDispatchPermissionMode } from './permissionMode';
import { formatSourceDeviceContext } from './sourceDeviceContext';
import type { HeteroDispatchDeps, HeteroDispatchInput } from './types';
import { settleInOrder } from './utils';

/** How many stored attachment keys are signed at once, per level. */
const SIGN_URL_CONCURRENCY = 5;

const log = debug('northcx-server:ai-agent-service');

/**
 * Everything a dispatch target needs that does not depend on where the run
 * goes: the resume session, the operation JWT, the topic and its repos, the
 * recovery history, the agent's own context, and the CLI request itself.
 */
export const prepareHeteroRun = async (
  deps: HeteroDispatchDeps,
  ctx: Pick<
    ExecRunContext,
    | 'agentConfig'
    | 'appContext'
    | 'assistantMessageId'
    | 'prompt'
    | 'shareGate'
    | 'topicId'
    | 'userMessageId'
    | 'userMessageMetadata'
    | 'trigger'
  >,
  input: Pick<
    HeteroDispatchInput,
    | 'builtinTools'
    | 'callerContexts'
    | 'callerTools'
    | 'heterogeneousProvider'
    | 'heteroType'
    | 'runtimePrompt'
    | 'operationTaskId'
    | 'pinnedHeterogeneousTopicModel'
    | 'runAttachments'
    | 'selfMessageIds'
    | 'reservedOperationId'
  >,
  operationId: string,
) => {
  const { agentConfig, appContext, assistantMessageId, prompt, topicId, userMessageMetadata } = ctx;
  const {
    heteroType,
    heterogeneousProvider,
    operationTaskId,
    pinnedHeterogeneousTopicModel,
    runAttachments,
    selfMessageIds,
  } = input;

  const { shareGate } = ctx;
  // Read resume session id for next-turn continuity. A share visitor's topic
  // is hidden from a default-scoped read, so the visitor scope is needed to
  // find the session the previous turn recorded.
  const heteroService = new HeterogeneousAgentService(deps.db, deps.userId, {
    shareVisitor: shareGate
      ? { shareId: shareGate.shareId, visitorUserId: shareGate.visitorUserId }
      : undefined,
    workspaceId: deps.workspaceId,
  });
  const isChannelOperation = ctx.trigger === 'channel' && input.reservedOperationId === operationId;
  // A scheduled run replays the user's own message off history, so it has
  // no fresh user row; server-started `chat` deliveries have none either.
  const isUserTurn =
    (ctx.trigger === RequestTrigger.Chat && !!ctx.userMessageId) ||
    ctx.trigger === RequestTrigger.Scheduled;

  // The server derives the agent and topic from this operation, never from the CLI.
  const capabilities = heteroOperationCapabilities({
    // Words another agent, a bot user or a provider event put in the owner's topic.
    agentSent: !!(
      userMessageMetadata?.agentSender ||
      userMessageMetadata?.agentDispatch ||
      userMessageMetadata?.botSender ||
      userMessageMetadata?.externalOrigin
    ),
    channel: isChannelOperation,
    channelsEnabled:
      isUserTurn &&
      !operationTaskId &&
      !shareGate &&
      (await isChannelEnabled(deps.userId).catch(() => false)),
    shareVisitor: !!shareGate,
    taskId: operationTaskId,
    userTurn: isUserTurn,
  });

  // Sign an operation-scoped JWT so the CLI can authenticate against
  // heteroIngest / heteroFinish without full user credentials.
  const signOperationJwt = async () => {
    try {
      return await signHeteroOperationJWT({
        capabilities,
        operationId,
        userId: deps.userId,
        workspaceId: deps.workspaceId,
      });
    } catch (err) {
      log('execAgent: failed to sign operation JWT for hetero run: %O', err);
      throw new Error('Failed to sign operation JWT for hetero agent', { cause: err });
    }
  };

  // Recovery history is reserved for the CLI's retry without native resume.
  // Amp threads are server-backed, so they rely on native continuation
  // exclusively and never need this local-file fallback. Never rejects.
  const loadRecentMessages = async () => {
    if (heteroType === 'amp') return;
    try {
      // `allowShareVisitor`: this is the RUN's own topic, already resolved
      // and authorized upstream. An agent-share visitor run executes under
      // the creator's identity, so without the opt-in `query()`'s
      // creator-facing default would hand the agent an empty history.
      return await deps.messageModel.query({ topicId, pageSize: 200 }, { allowShareVisitor: true });
    } catch (err) {
      log('execAgent: failed to load conversation history for hetero context: %O', err);
    }
  };

  // Every read below depends only on the request, so they start together
  // instead of one after another. The best-effort history read never rejects;
  // the required ones are settled in their old order so a failure surfaces the
  // same error the sequential code threw. Nothing here writes.
  const recentMessagesPromise = traceHeteroStage('history', loadRecentMessages);
  const [resumeSessionId, operationJwt, topic] = await settleInOrder([
    // A sub-agent resumes its own session, never the topic's: the topic's
    // belongs to the conversation's agent or to another sub-agent. The thread
    // decides, not `isolationThread`: that flag is only set when the sub-agent
    // is spawned, and a later message in its thread has to resume it too.
    traceHeteroStage('resume_session', () =>
      appContext?.threadId
        ? heteroService.getThreadResumeSessionId(appContext.threadId, topicId)
        : heteroService.getHeterogeneousResumeSessionId(topicId),
    ),
    traceHeteroStage('sign_operation_jwt', signOperationJwt),
    traceHeteroStage('topic', () => deps.topicModel.findById(topicId)),
  ]);
  const topicRepos: string[] = topic?.metadata?.repos ?? [];
  const permissionMode = resolveDispatchPermissionMode({
    heteroType,
    topicMetadata: topic?.metadata,
  });
  // An `lh` that never reports the mode back is flagged when the run ends.
  const permissionModeReportPromise = expectPermissionModeReport(deps.topicModel, {
    mode: permissionMode,
    operationId,
    topicId,
  }).catch((error) => log('execAgent: permission mode report marker failed: %O', error));

  const collaborationModePromise = resolveDispatchCollaborationMode(deps.db, deps.userId, {
    heteroType,
    topicMetadata: topic?.metadata,
  });

  // The primary resumed attempt already has native history and must not get
  // a serialized duplicate. A resumed session still needs the prompts of runs
  // stopped before the CLI recorded them; the history is withheld from it.
  const buildRecoveryHistory = async (): Promise<{
    conversationHistory?: ConversationHistoryEntry[];
    unansweredUserTurns?: UnansweredUserTurn[];
  }> => {
    const recentMsgs = await recentMessagesPromise;
    if (!recentMsgs) return {};
    // Assigned before the attachments are signed: a signing failure drops only
    // the unanswered turns, never the text history the resume fallback needs.
    let conversationHistory: ConversationHistoryEntry[] | undefined;
    try {
      const topicMsgs = recentMsgs.filter((m) => !m.threadId && !selfMessageIds.has(m.id));
      const turns = topicMsgs
        .filter(
          (m) =>
            (m.role === 'user' || m.role === 'assistant') &&
            m.content &&
            m.content !== LOADING_FLAT,
        )
        .slice(-30)
        .map((m) => ({
          content: m.content ?? '',
          role: m.role as 'assistant' | 'user',
        }));
      conversationHistory = turns.length > 0 ? turns : undefined;
      if (!resumeSessionId) return { conversationHistory };
      const unanswered = collectUnansweredUserTurns(topicMsgs, prompt);
      if (unanswered.length === 0) return { conversationHistory };
      // The query returns stored file keys; sign them like the current turn's attachments.
      const fileService = unanswered.some((turn) => turn.files.length > 0)
        ? new FileService(deps.db, deps.userId, deps.workspaceId)
        : undefined;
      // Both lists come from stored rows, so cap the URL signing they fan out into.
      const unansweredUserTurns = await pMap(
        unanswered,
        async (turn) => ({
          ...turn,
          files: await pMap(
            turn.files,
            async (file) => ({
              ...file,
              url: (await fileService?.getFullFileUrl(file.url)) || file.url,
            }),
            { concurrency: SIGN_URL_CONCURRENCY },
          ),
        }),
        { concurrency: SIGN_URL_CONCURRENCY },
      );
      return { conversationHistory, unansweredUserTurns };
    } catch (err) {
      log('execAgent: failed to load conversation history for hetero context: %O', err);
      return { conversationHistory };
    }
  };

  // Primary context omits history (a failed native resume retries with the full
  // fallback). The task viewed in a Tasks side chat and the content the user attached to this message
  // ride along — the same selection context the desktop's in-process run hands
  // its CLI. These reads are independent of each other and of the history, so
  // they overlap too.
  const [
    { conversationHistory, unansweredUserTurns },
    [viewedTaskContext, expertiseContext],
    inlineImages,
  ] = await settleInOrder([
    buildRecoveryHistory(),
    traceHeteroStage('system_context', () =>
      Promise.all([
        buildViewedTaskContextPrompt(deps, appContext, operationTaskId),
        // The agent's learned expertise, which an in-app run gets from the
        // context engine; a hetero run is dispatched before that is built.
        // Learned expertise is the agent's memory, which `runtimePrompt: 'none'` leaves out.
        input.runtimePrompt === 'none'
          ? undefined
          : buildHeteroExpertiseContext(deps, {
              agentId: appContext?.agentSignal?.agentId ?? agentConfig.id,
              shareGate,
            }),
      ]),
    ),
    // Images pasted into the message body ride in the markdown as file links,
    // which the CLI reads as plain text: hand them over as images too. Not for
    // a share visitor, whose prompt must not resolve the owner's files.
    ctx.shareGate
      ? Promise.resolve([])
      : resolveInlineImages(
          deps,
          prompt,
          (runAttachments.imageList ?? []).map((image) => image.id),
        ).catch((error) => {
          log('execAgent: failed to resolve inline images for hetero run: %O', error);
          return [];
        }),
  ]);

  const providerContext = agentConfig.agencyConfig?.heterogeneousProvider?.systemContext;
  // `runtimePrompt: 'none'` callers bring their own instructions: the agent keeps
  // its own context and role, and nothing NorthCX would add about the conversation.
  const bareRuntime = input.runtimePrompt === 'none';
  const appendsSystemPrompt = usesHeterogeneousAgentSystemRole(heteroType);
  const callerToolPlan = planHeteroCallerTools({
    appendsSystemPrompt,
    builtinTools: input.builtinTools,
    callerContexts: input.callerContexts,
    callerTools: input.callerTools,
  });
  const contextSelections = userMessageMetadata?.contextSelections;
  const pageSelections = userMessageMetadata?.pageSelections;
  const selectionContext = contextSelections?.length
    ? formatContextSelections(contextSelections)
    : pageSelections?.length
      ? formatPageSelections(pageSelections)
      : undefined;
  // A share visitor's turn opens by saying who is writing, so the agent stops
  // treating the visitor as the machine's owner and delivers files as Works.
  const agentSystemContext = bareRuntime
    ? joinSystemContext(providerContext, callerToolPlan.turnContext)
    : joinSystemContext(
        shareGate ? shareVisitorContextPrompt : undefined,
        providerContext,
        viewedTaskContext,
        selectionContext,
        // When the user sent this turn, in their timezone: the CLI's own clock is
        // the machine's, which need not be where the user is.
        formatSentAtTag(userMessageMetadata?.sentAt),
        formatSourceDeviceContext(userMessageMetadata?.sourceDevice),
        isChannelOperation ? CHANNEL_CLI_INSTRUCTIONS : undefined,
        capabilities.includes('channel:post')
          ? 'When asked to send a message, use `lh channel list --json` to find destinations and `lh channel post --user <userId> -c "…"` or `--channel <channelId>` to post as yourself. Confirm ambiguous recipients. Private replies go to direct Channel conversations with you and never wake this Topic.'
          : undefined,
        callerToolPlan.turnContext,
      );
  // Feed the resolved images (signed URLs) to the dispatched CLI for vision —
  // mirrors the local-mode path, where the client feeds the persisted
  // message's imageList into `sendPrompt`. Reuses the shared resolution above
  // so bot/IM and SPA gateway attachments are handled identically.
  const heteroImages = [
    ...(runAttachments.imageList ?? []).map((image) => ({ id: image.id, url: image.url })),
    ...inlineImages,
  ];
  const heteroImageList = heteroImages.length > 0 ? heteroImages : undefined;
  // Protocol runtimes (DeepSeek Harness) also launch through `lh hetero exec`
  // and need the selector flags (e.g. `--model <tuple>`) built for it, even
  // though they are not local-CLI descriptor agents.
  const heteroExecArgs =
    isLocalHeterogeneousType(heteroType) || isLocalRuntimeHeterogeneousType(heteroType)
      ? buildHeteroExecArgs(
          heterogeneousProvider?.type === heteroType
            ? applyTopicModelToHeterogeneousProvider(
                heterogeneousProvider,
                pinnedHeterogeneousTopicModel,
              )
            : { type: heteroType },
        )
      : undefined;

  await permissionModeReportPromise;
  const heteroParams = {
    agentType: heteroType,
    assistantMessageId,
    // Forward only the launch source choice to the device, not the agent's env.
    claudeCodeEntrypoint:
      heteroType === 'claude-code'
        ? resolveClaudeCodeEntrypoint(
            heterogeneousProvider?.type === heteroType
              ? heterogeneousProvider.env?.[CLAUDE_CODE_ENTRYPOINT_ENV]
              : undefined,
          )
        : undefined,
    // A share visitor's run executes on the agent owner's machine: the visitor
    // must not approve actions there and the owner is not watching, so Claude
    // Code's permission requests are denied with a reason instead of carded.
    denyToolPermissions: shareGate ? true : undefined,
    // The Codex Plan switch before the runtime is known; the device dispatch
    // narrows it (`forDeviceRuntime`).
    collaborationMode: await collaborationModePromise,
    imageList: heteroImageList,
    jwt: operationJwt,
    operationId,
    permissionMode,
    // Non-image attachments have no content block a CLI accepts, so they ride
    // in the prompt as download links — otherwise the agent never sees them.
    prompt: appendAttachedFilesToPrompt(prompt, collectHeteroAttachedFiles(runAttachments)),
    repos: topicRepos,
    resumeSessionId,
    // The agent's core instruction reaches the CLI's system prompt; the device
    // dispatch adds the context that opens the user's turn.
    systemPrompt: joinSystemContext(
      bareRuntime
        ? appendsSystemPrompt
          ? (agentConfig.systemRole ?? undefined)
          : undefined
        : buildHeterogeneousSystemPrompt(heteroType, {
            builtinTools: callerToolPlan.builtinTools,
            systemRole: agentConfig.systemRole,
          }),
      callerToolPlan.systemPromptContext,
    ),
    ...(callerToolPlan.builtinTools && { builtinTools: callerToolPlan.builtinTools }),
    ...(callerToolPlan.callerTools && { callerTools: callerToolPlan.callerTools }),
    ...(bareRuntime && { runtimePrompt: 'none' as const }),
    topicId,
    userId: deps.userId,
  };

  return {
    agentSystemContext,
    bareRuntime,
    callerToolConflict: callerToolPlan.conflict,
    conversationHistory,
    expertiseContext,
    heteroExecArgs,
    heteroParams,
    resumeSessionId,
    topic,
    topicRepos,
    unansweredUserTurns,
  };
};

export type PreparedHeteroRun = Awaited<ReturnType<typeof prepareHeteroRun>>;
