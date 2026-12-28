import { act } from 'react-dom/test-utils';
import { beforeEach } from 'vitest';
import type * as ZustandTraditional from 'zustand/traditional';

/** Every store made through this goes back to its first state before each test. */
export const resettingStores = ({
  createWithEqualityFn: actualCreate,
}: typeof ZustandTraditional) => {
  const resets = new Set<() => void>();

  beforeEach(() => {
    act(() => {
      for (const reset of resets) reset();
    });
  });

  const create = (createState: any) => {
    const store = actualCreate(createState, Object.is);
    const initialState = store.getState();
    resets.add(() => store.setState(initialState, true));
    return store;
  };

  return { createWithEqualityFn: (f: any) => (f === undefined ? create : create(f)) };
};
