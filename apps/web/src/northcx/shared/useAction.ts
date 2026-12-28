import { toast } from '@lobehub/ui';
import { useState } from 'react';

/** Runs what a button does, says how it went, and loads the page again. */
export const useAction = (onChanged: () => Promise<unknown>) => {
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(done);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      await onChanged().catch(() => {});
      setBusy(false);
    }
  };
  return { busy, run };
};
