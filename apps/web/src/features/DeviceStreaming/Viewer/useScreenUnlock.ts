import { useEffect, useState } from 'react';

import type { UnlockOutcome, ViewerClient, ViewerSnapshot } from './client/ViewerClient';
import { isDesktopValue } from './client/viewerState';

export type UnlockFailure = Extract<UnlockOutcome, 'not_allowed' | 'still_locked'>;

interface ScreenUnlockOptions {
  snapshot: ViewerSnapshot;
  viewer: ViewerClient;
}

export const useScreenUnlock = ({ snapshot, viewer }: ScreenUnlockOptions) => {
  const locked =
    snapshot.screenLocked && isDesktopValue(snapshot.streaming) && snapshot.connection !== 'ended';
  const [failure, setFailure] = useState<UnlockFailure>();

  useEffect(() => {
    if (!locked) setFailure(undefined);
  }, [locked]);

  const submit = async (password: string) => {
    setFailure(undefined);
    const outcome = await viewer.unlock(password);
    if (outcome === 'still_locked' || outcome === 'not_allowed') setFailure(outcome);
    return outcome === 'unlocked';
  };

  return { failure, locked, submit };
};
