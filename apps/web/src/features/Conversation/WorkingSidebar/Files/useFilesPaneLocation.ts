import { deviceSelectors, useDeviceStore } from '@/store/device';

import { filesLocationContextKey, useRememberedFilesLocation } from './useRememberedFilesLocation';

interface FilesPaneLocationParams {
  activeAgentId?: string;
  /** This machine or a bound device can read a filesystem tree. */
  filesystemEnvironmentAvailable: boolean;
  remoteDeviceId?: string;
  /** The conversation whose sandbox the tree is read from. */
  sandboxTopicId?: string;
  topicId?: string;
  workingDirectory?: string;
}

export interface FilesPaneLocation {
  deviceId?: string;
  directory?: string;
  /** A sandbox tree is read through its conversation, not a device. */
  isSandbox: boolean;
}

/**
 * Which tree the Files tab shows: host + directory.
 *
 * A sandbox is read through its conversation, from the directory it starts in,
 * so it is final at once. A device-backed directory is only final once the device list has
 * loaded; until then the tree opens where this conversation last was, so its
 * cached index can paint instead of a home-directory read or a missing tab.
 *
 * A directory is only showable when something can actually read it: the
 * sandbox through its session, a device or this machine through the
 * filesystem. A topic can carry a path persisted on a desktop the web client
 * has no way to reach, and that path is not a tree — it is a string.
 */
export const useFilesPaneLocation = ({
  activeAgentId,
  filesystemEnvironmentAvailable,
  remoteDeviceId,
  sandboxTopicId,
  topicId,
  workingDirectory,
}: FilesPaneLocationParams): FilesPaneLocation => {
  const isSandbox = !!sandboxTopicId;

  // Not `isDeviceListLoaded`: a hydrated copy already counts as loaded but its
  // `workingDirs` are stale, so treating it as settled would replace the
  // conversation's remembered directory before the server confirms the list.
  const devicesSettled = useDeviceStore(deviceSelectors.isDeviceListConfirmed);
  // A sandbox has its own backend, and without a filesystem environment there
  // is nothing this client can read or mutate: never open a remembered path in
  // either case. A device id is still passed while its directory resolves so a
  // same-host saved tree can paint before the device list answers.
  const canReadFilesystem = !isSandbox && filesystemEnvironmentAvailable;
  const filesLocation = useRememberedFilesLocation(
    canReadFilesystem ? filesLocationContextKey(topicId, activeAgentId) : undefined,
    canReadFilesystem ? { deviceId: remoteDeviceId, directory: workingDirectory } : undefined,
    devicesSettled,
  );

  return {
    deviceId: filesLocation?.deviceId,
    // The empty string is the directory the sandbox starts in.
    directory: isSandbox ? '' : filesLocation?.directory,
    isSandbox,
  };
};
