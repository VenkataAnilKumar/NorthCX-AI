import { type ElectronState } from '../initialState';

const isSyncActive = (s: ElectronState) => s.dataSyncConfig.active ?? false;

const storageMode = (s: ElectronState) => s.dataSyncConfig.storageMode;

/** The configured server this client syncs with. */
const remoteServerUrl = (s: ElectronState) => s.dataSyncConfig.remoteServerUrl || '';

/**
 * Returns the raw remoteServerUrl from config without transformation.
 * Use this when you need the original configured value (e.g., for editing forms).
 */
const rawRemoteServerUrl = (s: ElectronState) => s.dataSyncConfig.remoteServerUrl || '';

export const electronSyncSelectors = {
  isSyncActive,
  rawRemoteServerUrl,
  remoteServerUrl,
  storageMode,
};
