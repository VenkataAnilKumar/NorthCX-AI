import { useEffect } from 'react';

import { mutate } from './client';

export const RETRY_MS = 30_000;

/** Loads what waits for people again, wherever it is on screen. */
const reload = (lists: string[]) =>
  mutate(
    (key) =>
      Array.isArray(key) &&
      key[0] === 'northcx' &&
      (lists.includes(key[1]) || key[1] === 'conversation'),
  );

/**
 * Listens for changes while this window is visible. A hidden window lets go of its connection:
 * a browser allows only a few per site. The lists are also asked for every few seconds, so
 * nothing is missed when this does not work.
 */
export const useLiveUpdates = () => {
  useEffect(() => {
    let source: EventSource | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const close = () => {
      clearTimeout(retry);
      source?.close();
      source = undefined;
    };
    const open = () => {
      close();
      if (document.hidden) return;
      const opened = new EventSource('/webapi/northcx/live');
      source = opened;
      opened.addEventListener('changed', (event) => {
        void reload(JSON.parse(event.data).lists);
      });
      opened.addEventListener('error', () => {
        // The browser connects again by itself after a cut, but not after an error answer.
        if (opened.readyState === EventSource.CLOSED) retry = setTimeout(open, RETRY_MS);
      });
    };

    open();
    document.addEventListener('visibilitychange', open);
    return () => {
      document.removeEventListener('visibilitychange', open);
      close();
    };
  }, []);
};
