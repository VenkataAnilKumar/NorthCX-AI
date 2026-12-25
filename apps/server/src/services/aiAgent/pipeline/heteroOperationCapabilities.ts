import type { HeteroOperationCapability } from '@/libs/trpc/utils/internalJwt';

/**
 * What a heterogeneous run's operation token may do.
 *
 * `channel:read` and `channel:message` let a Channel dispatch read its own conversation
 * (`lh channel history|message`) and ask Agents in the requester's other Channels
 * (`lh channel list|send`), as the requester, never as the device owner. Only a Channel run gets
 * them: asking another Agent needs a Channel to bring what it concludes back to.
 *
 * `channel:post` gives a person's own Topic turn the directory and explicit-target text
 * posts as the running Agent. It grants no Channel history, progress updates or Agent asks.
 *
 * `work:write` lets every run register the files and links it produced as Work
 * cards under its reply (`lh work create|update`). The Work lands in the run's
 * own topic; a share visitor's run included, whose Works stay fenced to that
 * visitor topic exactly like the ones its completion scan registers.
 *
 * `caller:act` lets the agent's own `lh` commands use ordinary user endpoints
 * as the user who started the run, in the run's workspace, while the run lasts.
 * Without it they were refused, and on a shared device the only other identity
 * at hand is the login of whoever enrolled it. A share visitor's run never gets
 * it: the visitor is not a member who may act in the workspace.
 *
 * `tools:exec` lets the run search and execute its agent's NorthCX tools through
 * the builtin MCP (`northcx_search` / `northcx_exec`), under the same per-agent
 * tool policy a native run dispatches with. A share visitor's run never gets it:
 * those tools act with the creator's data and connectors.
 *
 * `vault:request` lets a run the user sent in their own conversation post a
 * credential card there (`lh vault request`): they save or allow the keys on it,
 * and the agent's next run in that conversation gets them in its environment.
 * Only that run gets it, because the token follows who started the run: a Task run, a
 * server-started run, a turn another agent sent and a share visitor's run do
 * not answer the owner's own words, and a Channel run asks on the Channel's own
 * card (`channel:read`).
 *
 * Renewal copies the minted claims, so a run never gains any of them later.
 */
export const heteroOperationCapabilities = (
  options: {
    /**
     * The turn answers a message another agent, a bot user or a provider event put in the
     * owner's topic (`metadata.agentSender`, `botSender`, `externalOrigin`), not words the owner
     * typed: it never asks for keys.
     */
    agentSent?: boolean;
    channel?: boolean;
    /** Whether this deployment provides Channels to the requester. */
    channelsEnabled?: boolean;
    /**
     * A share visitor drives the run. It gets only the run's own callbacks.
     */
    shareVisitor?: boolean;
    taskId?: string;
    /** The run answers a message the user sent: a chat turn or one they scheduled. */
    userTurn?: boolean;
  } = {},
): HeteroOperationCapability[] => {
  if (options.shareVisitor)
    return [
      'hetero:ingest',
      ...(options.channel ? (['channel:owner'] as const) : []),
      'hetero:finish',
      'hetero:intervention:read',
      'work:write',
    ];

  const directUserTurn = !!options.userTurn && !options.channel && !options.taskId;
  const ownTopicTurn = directUserTurn && !options.agentSent;
  return [
    'caller:act',
    'hetero:ingest',
    ...(options.channel ? (['channel:read', 'channel:message'] as const) : []),
    'hetero:finish',
    'hetero:intervention:read',
    'tools:exec',
    ...(ownTopicTurn && options.channelsEnabled ? (['channel:post'] as const) : []),
    ...(ownTopicTurn ? (['vault:request'] as const) : []),
    'work:write',
  ];
};
