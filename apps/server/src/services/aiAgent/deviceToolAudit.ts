import debug from 'debug';

import type { DeviceAccessReason } from './deviceAccessPolicy';

export type { DeviceAccessReason } from './deviceAccessPolicy';
export { isDeviceToolIdentifier } from './deviceToolRegistry';

const log = debug('northcx-server:agent-device-tool-audit');

export interface DeviceToolAuditEntry {
  apiName: string;
  canUseDevice: boolean;
  messageId?: string;
  operationId?: string;
  reason: DeviceAccessReason;
  toolIdentifier: string;
  topicId?: string;
  userId?: string;
}

/**
 * Emit one audit record per device-tool dispatch. Caller is responsible for
 * gating on `isDeviceToolIdentifier(...)` first — calling this for non-device
 * tools is a no-op contract violation, not a runtime guard.
 *
 * Reason for being a logger (not a DB table): the goal here is post-incident
 * forensics ("who triggered this read_file?"), not real-time risk control.
 * The debug namespace keeps it cheap, fire-and-forget, and consistent with
 * the existing `northcx-server:device-gateway` line at the actual proxy dispatch.
 *
 * Sensitive payloads (file contents, shell stdout, tool args) are NEVER
 * recorded here — only identity + decision metadata.
 */
export const logDeviceToolAudit = (entry: DeviceToolAuditEntry): void => {
  log(
    'device-tool-call %s:%s userId=%s topicId=%s operationId=%s reason=%s canUseDevice=%s',
    entry.toolIdentifier,
    entry.apiName,
    entry.userId ?? '-',
    entry.topicId ?? '-',
    entry.operationId ?? '-',
    entry.reason,
    entry.canUseDevice,
  );
};
