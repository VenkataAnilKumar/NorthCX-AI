import { isDesktop } from '@northcx/const';

import { useElectronStore } from '@/store/electron';
import { electronSyncSelectors } from '@/store/electron/selectors';
import { getServerConfigStoreState } from '@/store/serverConfig';

const getAppOrigins = (): string[] => {
  if (!isDesktop) return [window.location.origin];

  const state = useElectronStore.getState();
  const remoteServerUrl = electronSyncSelectors.remoteServerUrl(state);
  return remoteServerUrl ? [remoteServerUrl] : [];
};

/** The host the server builds `/f/:id` links on (`EDGE_URL` or `LOBEHUB_URL`), if any. */
const getConfiguredOrigin = () => getServerConfigStoreState()?.serverConfig?.fileLinkOrigin;

/**
 * The origins file links should be classified against. On desktop the
 * renderer's own origin isn't the app's — exported files are absolute URLs
 * pointing at the remote server, so that's what has to match (see useAppOrigin,
 * this helper's hook equivalent).
 *
 * A deployment that sets `EDGE_URL` or `LOBEHUB_URL` builds file links on that
 * host, which can differ from the one the client runs on, so its origin counts too.
 */
export const getFileLinkOrigins = (): string[] => {
  if (typeof window === 'undefined') return [];

  const origins = getAppOrigins();
  const configured = getConfiguredOrigin();
  if (configured && !origins.includes(configured)) origins.push(configured);

  return origins;
};

/** Whether an absolute URL is a `/f/:id` link to a file this app already stores. */
export const isOwnFileProxyUrl = (url: URL): boolean => {
  if (!url.pathname.startsWith('/f/')) return false;

  const origins = getFileLinkOrigins().map((origin) => new URL(origin).origin);
  return origins.includes(url.origin);
};

/** The public `/f/:id` link for a file the client knows only by id. */
export const buildFileProxyUrl = (fileId: string, appOrigin: string): string =>
  `${getConfiguredOrigin() ?? appOrigin}/f/${encodeURIComponent(fileId)}`;
