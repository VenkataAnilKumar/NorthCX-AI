import { type ReplicaSyncResult } from '@/libs/replica';
import type { StoreSetter } from '@/store/types';
import { setNamespace } from '@/utils/storeDebug';

import { initialState, type SandboxState } from './initialState';
import { SandboxPrivateAction } from './privateAction';
import { SANDBOX_SCOPE_ENTRY } from './projection';
import { useSandboxStore } from './store';

const n = setNamespace('sandbox');

type Setter = StoreSetter<SandboxState>;

interface UseFetchEntitlementOptions {
  /** Revalidate when the window regains focus. Defaults to `true`. */
  revalidateOnFocus?: boolean;
}

export class SandboxActionImpl {
  readonly #private: SandboxPrivateAction;
  readonly #set: Setter;

  constructor(set: Setter, privateAction: SandboxPrivateAction) {
    this.#set = set;
    this.#private = privateAction;
  }

  /**
   * The active workspace's sandbox-storage entitlement. Read it with
   * `sandboxSelectors.entitlement`.
   */
  useFetchEntitlement = (
    enabled: boolean,
    { revalidateOnFocus = true }: UseFetchEntitlementOptions = {},
  ): ReplicaSyncResult =>
    this.#private.entitlement.useSync(enabled ? SANDBOX_SCOPE_ENTRY : null, { revalidateOnFocus });

  /** Where a bound instance's files live; read it with `sandboxSelectors.instanceDirectory`. */
  useFetchInstanceDirectory = (instanceId?: string | null): ReplicaSyncResult =>
    this.#private.instanceDirectory.useSync(instanceId || null);

  reset = (): void => {
    this.#set(initialState, false, n('reset'));
  };
}

const { getState, setState } = useSandboxStore;

export const sandboxActions = new SandboxActionImpl(
  setState,
  new SandboxPrivateAction(setState, getState),
);
