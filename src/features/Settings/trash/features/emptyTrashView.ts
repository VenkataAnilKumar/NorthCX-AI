import { normalizeAsyncError } from '@/libs/swr/normalizeError';

/**
 * "Empty" sweeps every root the view covers, so it is only offered on a
 * settled view: counts the server has just confirmed (not a cached copy still
 * revalidating) to show what will be purged, and no failed request whose stale
 * rows could misstate it.
 */
export const canEmptyTrashView = ({
  countsSettled,
  filterCount,
  hasError,
  itemCount,
}: {
  /** The counts are not being revalidated right now. */
  countsSettled: boolean;
  /** Roots the view covers; `undefined` while the counts are not loaded. */
  filterCount: number | undefined;
  hasError: boolean;
  itemCount: number;
}): boolean => countsSettled && !hasError && itemCount > 0 && !!filterCount;

/** The server refused an "empty trash" batch because the active workspace changed mid-sweep. */
export const isScopeChangedError = (error: unknown): boolean =>
  !!error && normalizeAsyncError(error).code === 'PRECONDITION_FAILED';
