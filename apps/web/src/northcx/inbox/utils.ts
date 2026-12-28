import type { NorthCXApproval, NorthCXDraftDecision } from '@northcx/types';

/** Why an approved action failed, in the action's own words. */
export const failureOf = ({ result, state }: Pick<NorthCXApproval, 'result' | 'state'>) => {
  if (state !== 'failed') return undefined;
  const error = (result as { error?: unknown } | null)?.error;
  return typeof error === 'string' ? error : undefined;
};

/** What is known about an approved action that was cut off because the server stopped. */
export const interruptionOf = ({ result, state }: Pick<NorthCXApproval, 'result' | 'state'>) => {
  if (state !== 'interrupted') return undefined;
  return (result as { started?: unknown } | null)?.started === false
    ? 'The agent server stopped after this was approved and before it started. It should not have happened, but check.'
    : 'The agent server stopped while this was running. It may or may not have happened.';
};

/** Who looked whether an interrupted action happened, and what they found. */
export const checkOf = ({ result }: Pick<NorthCXApproval, 'result'>) => {
  const { checkedBy, checkNote } = (result ?? {}) as { checkedBy?: unknown; checkNote?: unknown };
  return typeof checkedBy === 'string' && typeof checkNote === 'string'
    ? { by: checkedBy, note: checkNote }
    : undefined;
};

/** The words for the reasons NorthCX knows. */
export const DRAFT_REASONS: Record<string, string> = {
  incomplete: 'Something is missing',
  other: 'Something else',
  tone: 'The tone is off',
  unsafe: 'It should never be said',
  wrong: 'It is wrong',
};

/** What sending does: words that are the agent's own go out as they are, anything else as the person's version. */
export const sendingOf = (
  draft: string,
  text: string,
  reasons: string[],
  note: string,
): NorthCXDraftDecision =>
  text.trim() === draft.trim()
    ? { action: 'send' }
    : { action: 'edit', note: note.trim() || undefined, reasons, text: text.trim() };
