import { TRPCClientError } from '@trpc/client';
import { describe, expect, it } from 'vitest';

import { canEmptyTrashView, isScopeChangedError } from './emptyTrashView';

const trpcError = (code: string) =>
  new TRPCClientError('refused', { result: { error: { data: { code } } } } as any);

describe('emptying the trash', () => {
  it('is offered only on a settled view that shows something', () => {
    const settled = { countsSettled: true, filterCount: 3, hasError: false, itemCount: 3 };

    expect(canEmptyTrashView(settled)).toBe(true);
    // A cached count still being revalidated may be stale.
    expect(canEmptyTrashView({ ...settled, countsSettled: false })).toBe(false);
    expect(canEmptyTrashView({ ...settled, filterCount: undefined })).toBe(false);
    expect(canEmptyTrashView({ ...settled, filterCount: 0 })).toBe(false);
    expect(canEmptyTrashView({ ...settled, hasError: true })).toBe(false);
    expect(canEmptyTrashView({ ...settled, itemCount: 0 })).toBe(false);
  });

  it('recognizes that the active workspace changed mid-sweep', () => {
    expect(isScopeChangedError(trpcError('PRECONDITION_FAILED'))).toBe(true);
    expect(isScopeChangedError(trpcError('NOT_FOUND'))).toBe(false);
    expect(isScopeChangedError(undefined)).toBe(false);
  });
});
