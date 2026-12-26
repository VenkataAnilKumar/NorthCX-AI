import type {
  AgentState,
  SandboxContextFact,
  SandboxContextSnapshot,
  SandboxUploadedFileFact,
} from '@northcx/agent-runtime';
import {
  formatUploadedFilesPrompt,
  SANDBOX_UPLOADED_FILES_DIR,
} from '@northcx/builtin-tool-cloud-sandbox';
import type { ContextFactProviders } from '@northcx/mecha';
import type { RuntimeAdditionalContextFragment } from '@northcx/types';

import type { RuntimeExecutorContext } from '@/server/modules/AgentRuntime/context';
import { redisService } from '@/server/services/redis';

/**
 * Keeping the cloud-sandbox block of the system prompt byte-stable.
 *
 * `{{sandbox_uploaded_files}}` (what the user uploaded) sits in the
 * cloud-sandbox tool's system role, at the very start of the prompt. Resolving
 * it live each step meant uploading a file — even while a run streamed —
 * rewrote the prefix, and every later request of the conversation missed the
 * provider prompt cache.
 *
 * It renders from a snapshot instead, and a change since is said further back:
 *
 *   msg[0] system  ← snapshot values, never rewritten while the cache is warm
 *   user msg #2    ← <sandbox_changes> on the turn that first saw the change,
 *                    replayed verbatim on every later turn
 *   tail           ← <sandbox_changes> while a change made mid-run has no
 *                    user message yet; re-rendered each step after the prefix
 *
 * Mirrors the skill index (`resolveSkillIndex`): later steps of a run reuse the
 * snapshot the run pinned; a run's first step continues the conversation's
 * stored snapshot while the cache can still be warm; otherwise (no snapshot, a
 * cold gap, or a history compression) it takes a fresh one.
 */

type UploadedFiles = SandboxUploadedFileFact[];
type UploadedFilesFact = SandboxContextFact<UploadedFiles>;

interface TurnMessage {
  createdAt?: Date | number | string;
  id?: string;
  role: string;
}

const toEpochMs = (value: TurnMessage['createdAt']): number | undefined => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'string') {
    const time = Date.parse(value);
    return Number.isFinite(time) ? time : undefined;
  }
  return undefined;
};

const latestCompressionId = (messages: TurnMessage[]): string | undefined =>
  messages.findLast((m) => m.role === 'compressedGroup')?.id;

const isFact = (value: unknown) =>
  value === undefined ||
  (!!value && typeof value === 'object' && Array.isArray((value as UploadedFilesFact).notes));

const isSnapshot = (value: unknown): value is SandboxContextSnapshot => {
  if (!value || typeof value !== 'object') return false;
  const snapshot = value as SandboxContextSnapshot;
  return typeof snapshot.takenAt === 'string' && isFact(snapshot.uploadedFiles);
};

const toFileFacts = (files: UploadedFiles): UploadedFiles =>
  files.map(({ name, size }) => ({ name, size }));

const byNameThenSize = (a: SandboxUploadedFileFact, b: SandboxUploadedFileFact) =>
  String(a.name).localeCompare(String(b.name)) || (a.size ?? -1) - (b.size ?? -1);

/** Order-insensitive: a reordered query is not a change. */
const comparable = (files: UploadedFiles | null) =>
  JSON.stringify(files && toFileFacts(files).sort(byNameThenSize));

const sameFiles = (a: UploadedFiles | null, b: UploadedFiles | null) =>
  comparable(a) === comparable(b);

// ---------------------------------------------------------------------------
// Pure decisions
// ---------------------------------------------------------------------------

export interface SandboxContextBase {
  /** The user message whose turn continues a stored snapshot; changes are noted on it. */
  continuingOn?: string;
  /** The snapshot was taken or continued by this step: pin it for the run. */
  pin: boolean;
  snapshot: SandboxContextSnapshot;
}

/** Pick the snapshot a step starts from. */
export const chooseSandboxContextBase = ({
  cacheTtlMs,
  messages,
  now,
  pinned,
  stored,
}: {
  cacheTtlMs: number;
  messages: TurnMessage[];
  now: Date;
  pinned?: unknown;
  stored?: unknown;
}): SandboxContextBase => {
  const compressionId = latestCompressionId(messages);

  if (isSnapshot(pinned) && pinned.compressionId === compressionId) {
    return { pin: false, snapshot: pinned };
  }

  const lastUserIndex = messages.findLastIndex((m) => m.role === 'user');
  const lastUser = messages[lastUserIndex];
  const triggeredAt = toEpochMs(lastUser?.createdAt);
  const previousAt = toEpochMs(messages[lastUserIndex - 1]?.createdAt);
  const warm =
    triggeredAt !== undefined && previousAt !== undefined && triggeredAt - previousAt <= cacheTtlMs;

  if (
    !pinned &&
    warm &&
    lastUser?.id &&
    isSnapshot(stored) &&
    stored.compressionId === compressionId
  ) {
    return { continuingOn: lastUser.id, pin: true, snapshot: stored };
  }

  return {
    pin: true,
    snapshot: { ...(compressionId && { compressionId }), takenAt: now.toISOString() },
  };
};

/** What the model last read: the newest visible note, else the snapshot value. */
const effectiveValue = (fact: UploadedFilesFact, visibleIds: Set<string>): UploadedFiles | null => {
  const note = fact.notes.findLast((n) => visibleIds.has(n.messageId));
  return note ? note.value : fact.value;
};

export interface AppliedUploadedFiles {
  /** What the system prompt renders. */
  rendered: UploadedFiles | null;
  snapshot: SandboxContextSnapshot;
  /** The live value still differs from what the model read: say it at the tail. */
  tail?: { value: UploadedFiles | null };
}

/**
 * Fold the live file list into the snapshot. The system prompt keeps the snapshot
 * value; a turn continuing the snapshot notes the difference on its user
 * message (once); whatever still differs goes to the tail.
 *
 * @returns the same snapshot object when nothing was added.
 */
export const applyUploadedFiles = (
  snapshot: SandboxContextSnapshot,
  live: UploadedFiles | null,
  { continuingOn, visibleIds }: { continuingOn?: string; visibleIds: Set<string> },
): AppliedUploadedFiles => {
  const existing = snapshot.uploadedFiles;

  // First time this conversation resolves the list (e.g. the tool was just
  // enabled — which changes the prompt anyway): it joins the snapshot as is.
  if (!existing) {
    return { rendered: live, snapshot: { ...snapshot, uploadedFiles: { notes: [], value: live } } };
  }

  let fact = existing;
  if (
    continuingOn &&
    !fact.notes.some((n) => n.messageId === continuingOn) &&
    !sameFiles(effectiveValue(fact, visibleIds), live)
  ) {
    fact = { ...fact, notes: [...fact.notes, { messageId: continuingOn, value: live }] };
  }

  const visibleAfter = continuingOn ? new Set([...visibleIds, continuingOn]) : visibleIds;
  const differs = !sameFiles(effectiveValue(fact, visibleAfter), live);

  return {
    rendered: fact.value,
    snapshot: fact === existing ? snapshot : { ...snapshot, uploadedFiles: fact },
    ...(differs && { tail: { value: live } }),
  };
};

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

/** Render one change. Deterministic, so a replayed note keeps its bytes. */
export const formatSandboxChanges = (files: UploadedFiles | null): string =>
  [
    'The files uploaded to the sandbox changed. This replaces the uploaded-files list in the system prompt.',
    formatUploadedFilesPrompt(files ?? []) ||
      `No user-uploaded files are synced into \`${SANDBOX_UPLOADED_FILES_DIR}\` anymore.`,
  ].join('\n');

/** The notes of a snapshot, rendered and keyed by the user message each belongs to. */
export const sandboxChangesByMessage = (
  snapshot: SandboxContextSnapshot,
): Record<string, string> | undefined => {
  const notes = snapshot.uploadedFiles?.notes ?? [];
  if (notes.length === 0) return undefined;
  return Object.fromEntries(
    notes.map((note) => [note.messageId, formatSandboxChanges(note.value)]),
  );
};

export const sandboxChangesTailFragment = (
  files: UploadedFiles | null,
): RuntimeAdditionalContextFragment => ({
  content: { text: formatSandboxChanges(files), type: 'text' },
  placement: 'virtual_tail',
  wrapper: { tag: 'sandbox_changes' },
});

// ---------------------------------------------------------------------------
// Server wiring
// ---------------------------------------------------------------------------

export interface SandboxContextTurn {
  /** Prompt-cache TTL of the provider the step calls. */
  cacheTtlMs: number;
  messages: TurnMessage[];
  /** The messages left after history truncation, when the agent limits history. */
  visibleMessages?: TurnMessage[];
}

export interface SandboxContextOutcome {
  /** Rendered notes keyed by the user message each belongs to. */
  changesByMessage?: Record<string, string>;
  /** Changes not yet on any user message (made mid-run). */
  tail?: RuntimeAdditionalContextFragment;
}

/**
 * Wraps the fact providers so the uploaded-file list answers from the
 * snapshot, and settles the snapshot once the facts are gathered: `finish`
 * pins it on the run and keeps it for the next run, and returns the notes.
 *
 * Nothing is read or written when the step never asks for the list.
 */
export const createSandboxContextResolver = ({
  agentId,
  ctx,
  now = new Date(),
  state,
  turn,
}: {
  agentId?: string;
  ctx: RuntimeExecutorContext;
  now?: Date;
  state: AgentState;
  turn: SandboxContextTurn;
}) => {
  const pinned = state.binding?.sandboxContext;
  const topicId = state.origin?.topicId ?? ctx.topicId;
  const scope =
    topicId && agentId ? { agentId, threadId: state.origin?.threadId, topicId } : undefined;
  const visibleIds = new Set(
    (turn.visibleMessages ?? turn.messages).flatMap((m) => (m.id ? [m.id] : [])),
  );

  let base: Promise<SandboxContextBase> | undefined;
  const loadBase = () =>
    (base ??= (async () => {
      // Only a run's first step may continue the stored snapshot.
      const stored = !pinned && scope ? await redisService.sandboxContext.get(scope) : undefined;
      return chooseSandboxContextBase({
        cacheTtlMs: turn.cacheTtlMs,
        messages: turn.messages,
        now,
        pinned,
        stored,
      });
    })());

  let current: SandboxContextSnapshot | undefined;
  let tail: { value: UploadedFiles | null } | undefined;

  return {
    wrap: (providers: ContextFactProviders): ContextFactProviders => {
      const { listSandboxFiles } = providers;
      if (!listSandboxFiles) return providers;
      return {
        ...providers,
        listSandboxFiles: async (id: string) => {
          const live = toFileFacts((await listSandboxFiles(id)) ?? []);
          const { continuingOn, snapshot } = await loadBase();
          const applied = applyUploadedFiles(snapshot, live, { continuingOn, visibleIds });
          current = applied.snapshot;
          tail = applied.tail;
          return applied.rendered ?? undefined;
        },
      };
    },

    finish: async (): Promise<SandboxContextOutcome> => {
      if (!base || !current) return {};
      const { continuingOn, pin, snapshot: start } = await base;
      if (pin || current !== start) {
        ctx.bindSandboxContext?.(current);
        const storedUnchanged = continuingOn !== undefined && current === start;
        if (scope && !storedUnchanged) await redisService.sandboxContext.set(scope, current);
      }
      const changesByMessage = sandboxChangesByMessage(current);
      return {
        ...(changesByMessage && { changesByMessage }),
        ...(tail && { tail: sandboxChangesTailFragment(tail.value) }),
      };
    },
  };
};
