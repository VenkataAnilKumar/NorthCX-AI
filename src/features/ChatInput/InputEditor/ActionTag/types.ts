/**
 * Action tag architecture:
 *
 * 1. Command      — Built-in, line-start only (slash menu), executed client-side before send
 * 2. Skill        — Skill package, inserted via @ mention, preloaded before execution
 * 3. Tool         — Explicit tool selection, inserted via @ mention, context injected directly
 * 4. ProjectSkill — Filesystem skill discovered from the project or execution device,
 *                   inserted via slash menu, serialized as literal `/skill-name` so the
 *                   runtime resolves and runs the skill itself.
 * 5. AgentSkill   — Agent-document skill bundle from `agentDocumentService`; the runtime
 *                   resolves the chip's identifier (`agent-document:<filename>`) against
 *                   the agent's document store at preload time.
 * 6. Credential   — A saved vault credential, inserted from the composer's vault menu.
 *                   The chip holds the key and display name only, never the value; it
 *                   serializes as `<credential key="..." name="..." />` and selects the
 *                   credentials tool so the run can use it through `northcx-creds`.
 */
export type ActionTagCategory =
  'command' | 'skill' | 'tool' | 'projectSkill' | 'agentSkill' | 'credential';

// Built-in commands: client-side intercepted, never sent to AI.
export type CommandType = 'compact' | 'newTopic';

/** The chip of the removed goals: messages written while they existed can still hold it. */
export const RETIRED_GOAL_COMMAND = 'goal';

// Skills use dynamic identifiers from agent config (plugin/tool identifiers)
export type SkillType = string & {};

export type ActionTagType = CommandType | SkillType;

export interface ActionTagData {
  category: ActionTagCategory;
  description?: string;
  icon?: string;
  label: string;
  type: ActionTagType;
}

// Built-in commands — line-start only, client-side execution
export const BUILTIN_COMMANDS: ActionTagData[] = [
  { category: 'command', label: 'newTopic', type: 'newTopic' },
  { category: 'command', label: 'compact', type: 'compact' },
];
