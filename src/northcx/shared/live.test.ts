import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { mutate } from './client';
import { RETRY_MS, useLiveUpdates } from './live';

vi.mock('./client', () => ({ mutate: vi.fn() }));

class FakeSource extends EventTarget {
  static readonly CLOSED = 2;
  static all: FakeSource[] = [];
  readyState = 1;

  constructor(readonly url: string) {
    super();
    FakeSource.all.push(this);
  }

  close() {
    this.readyState = FakeSource.CLOSED;
  }
}

const connected = () => FakeSource.all.filter(({ readyState }) => readyState !== 2);

const setHidden = (hidden: boolean) => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden);
  document.dispatchEvent(new Event('visibilitychange'));
};

describe('useLiveUpdates', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('EventSource', FakeSource);
    FakeSource.all = [];
    vi.mocked(mutate).mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('loads the lists that changed and the open conversation again, and nothing else', () => {
    renderHook(() => useLiveUpdates());
    connected()[0].dispatchEvent(
      new MessageEvent('changed', { data: '{"lists":["approvals","drafts"]}' }),
    );

    const matches = vi.mocked(mutate).mock.calls[0][0] as unknown as (key: unknown) => boolean;
    expect(matches(['northcx', 'approvals'])).toBe(true);
    expect(matches(['northcx', 'drafts', 'workspace-1'])).toBe(true);
    expect(matches(['northcx', 'conversation', 's1'])).toBe(true);
    expect(matches(['northcx', 'handoffs'])).toBe(false);
    expect(matches(['northcx', 'status'])).toBe(false);
    expect(matches(['documents', 'approvals'])).toBe(false);
    expect(matches('northcx')).toBe(false);
  });

  it('holds a connection only while the window is visible', () => {
    const { unmount } = renderHook(() => useLiveUpdates());
    expect(connected()).toHaveLength(1);
    setHidden(true);
    expect(connected()).toHaveLength(0);
    setHidden(false);
    expect(connected()).toHaveLength(1);
    unmount();
    expect(connected()).toHaveLength(0);
    setHidden(false);
    expect(connected()).toHaveLength(0);
  });

  it('tries again after an error answer, and leaves a cut to the browser', () => {
    renderHook(() => useLiveUpdates());
    const [first] = FakeSource.all;

    first.dispatchEvent(new Event('error'));
    act(() => void vi.advanceTimersByTime(RETRY_MS));
    expect(FakeSource.all).toHaveLength(1);

    first.close();
    first.dispatchEvent(new Event('error'));
    act(() => void vi.advanceTimersByTime(RETRY_MS));
    expect(FakeSource.all).toHaveLength(2);
    expect(connected()).toHaveLength(1);
  });
});
