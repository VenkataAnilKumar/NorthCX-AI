import { isDev } from '@/utils/env';

/**
 * Registers the store on `window.__NORTHCX_STORES[name]` as a getter that returns the current
 * snapshot from `store.getState()`. Runs in development, and in Desktop builds while remote
 * debugging is on: the preload sets `northcxEnv.exposeStores` before any store module loads, and
 * a CDP client can already evaluate code in the page, so the snapshots add no access.
 */
export function expose<T>(name: string, store: { getState: () => T }): void {
  if (typeof window === 'undefined') return;
  if (!isDev && !window.northcxEnv?.exposeStores) return;

  window.__NORTHCX_STORES ??= {};
  window.__NORTHCX_STORES[name] = () => store.getState();
}
