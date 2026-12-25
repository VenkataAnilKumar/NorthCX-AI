/**
 * Whether another device is shown under the same name as this group — e.g.
 * one machine's personal and workspace identities, which only this machine can
 * merge. `ownIds` are the group's own identities, never counted as namesakes.
 * Names resolve like the group title: the device's friendly name, then its
 * hostname.
 */
export const hasNamesakeDevice = ({
  devices,
  name,
  ownIds,
}: {
  devices: { deviceId: string; friendlyName?: string | null; hostname?: string | null }[];
  name: string;
  ownIds: readonly string[];
}): boolean =>
  devices.some(
    (device) =>
      !ownIds.includes(device.deviceId) && (device.friendlyName ?? device.hostname) === name,
  );

/**
 * A synthetic bucket (e.g. favorites) carries its own title and wins over any
 * registry lookup; only real `device:` buckets fall back to the device's names
 * and finally the unknown label.
 */
export const resolveDeviceGroupName = ({
  friendlyName,
  hostname,
  title,
  unknownLabel,
}: {
  friendlyName?: string | null;
  hostname?: string | null;
  title?: string | null;
  unknownLabel: string;
}): string => title ?? friendlyName ?? hostname ?? unknownLabel;
