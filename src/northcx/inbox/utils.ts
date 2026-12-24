import type { NorthCXApproval } from '@northcx/types';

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
