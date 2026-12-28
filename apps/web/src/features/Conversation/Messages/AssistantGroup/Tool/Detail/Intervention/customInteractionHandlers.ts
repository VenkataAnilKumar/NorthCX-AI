import { ClaudeCodeIdentifier } from '@northcx/builtin-tool-claude-code';
import { NorthCXAgentApiName, NorthCXAgentIdentifier } from '@northcx/builtin-tool-northcx-agent';
import {
  UserInteractionApiName,
  UserInteractionIdentifier,
} from '@northcx/builtin-tool-user-interaction';

const COPILOT_IDENTIFIER = 'copilot';
const CURSOR_IDENTIFIER = 'cursor';
const DEVIN_IDENTIFIER = 'devin';
const DROID_IDENTIFIER = 'droid';
const OPENCODE_IDENTIFIER = 'opencode';
const QODER_IDENTIFIER = 'qoder';

interface SubmitToolInteractionOptions {
  createUserMessage?: boolean;
  pluginState?: Record<string, unknown>;
  toolResultContent?: string;
}

interface CustomInteractionSubmitResult {
  options?: SubmitToolInteractionOptions;
  payload: Record<string, unknown>;
}

type CustomInteractionSubmitHandler = (
  payload: Record<string, unknown>,
) => Promise<CustomInteractionSubmitResult | undefined>;

const isNorthCXAgentAskUserQuestion = (identifier: string, apiName?: string) =>
  identifier === NorthCXAgentIdentifier && apiName === NorthCXAgentApiName.askUserQuestion;

const isAskUserQuestionCall = (identifier: string, apiName?: string) =>
  (identifier === UserInteractionIdentifier &&
    apiName === UserInteractionApiName.askUserQuestion) ||
  isNorthCXAgentAskUserQuestion(identifier, apiName);

const customInteractionSubmitHandlers: Array<{
  handler: CustomInteractionSubmitHandler;
  match: (identifier: string, apiName?: string) => boolean;
}> = [
  {
    // `createUserMessage: false` — the completed tool card already renders the
    // answers from `pluginState.askUserAnswers`, so the client runtime must
    // resume from the tool result instead of synthesizing a `role: 'user'`
    // message (which duplicated the answer as a user bubble). This also aligns
    // with the Gateway resume path, which never creates a user turn here.
    handler: async (payload) => ({
      options: { createUserMessage: false, pluginState: { askUserAnswers: payload } },
      payload,
    }),
    match: isAskUserQuestionCall,
  },
];

const findCustomInteractionSubmitHandler = (identifier: string, apiName?: string) =>
  customInteractionSubmitHandlers.find((entry) => entry.match(identifier, apiName))?.handler;

/**
 * Identifiers whose intervention component renders inline as a form (with
 * `onInteractionAction` callbacks) rather than the default approve / reject
 * approval UI. Hetero CLIs (CC AskUserQuestion etc.) need this surface
 * because the answer ships back through IPC, not through a synthetic user
 * turn.
 */
const HETERO_CUSTOM_INTERACTION_IDENTIFIERS = new Set<string>([
  'antigravity',
  ClaudeCodeIdentifier,
  'codex',
  COPILOT_IDENTIFIER,
  CURSOR_IDENTIFIER,
  DEVIN_IDENTIFIER,
  DROID_IDENTIFIER,
  OPENCODE_IDENTIFIER,
  QODER_IDENTIFIER,
]);

export const isHeteroInteractionIdentifier = (identifier: string) =>
  HETERO_CUSTOM_INTERACTION_IDENTIFIERS.has(identifier);

/**
 * northcx-agent reuses the user-interaction `askUserQuestion` card. Unlike the
 * standalone tool (whose whole identifier is a custom interaction), northcx-agent
 * has other APIs (createPlan / clearTodos …) that must keep the default
 * approve/reject UI — so only its `askUserQuestion` API is a custom interaction.
 */
export const isCustomInteractionIdentifier = (identifier: string, apiName?: string) =>
  identifier === UserInteractionIdentifier ||
  isNorthCXAgentAskUserQuestion(identifier, apiName) ||
  isHeteroInteractionIdentifier(identifier) ||
  Boolean(findCustomInteractionSubmitHandler(identifier, apiName));

export const prepareCustomInteractionSubmit = async (
  identifier: string,
  payload: Record<string, unknown>,
  apiName?: string,
): Promise<CustomInteractionSubmitResult> => {
  const handler = findCustomInteractionSubmitHandler(identifier, apiName);
  const result = await handler?.(payload);

  return result ?? { payload };
};
