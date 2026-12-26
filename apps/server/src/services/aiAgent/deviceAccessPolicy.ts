/**
 * Decision path produced by `resolveDeviceAccessPolicy`. Carried through to
 * `AgentToolsEngine` and the device-tool audit log so an operator can trace
 * which branch granted or denied access for a given turn.
 */
export type DeviceAccessReason =
  /** The account's own run (web / desktop / mobile UI, tasks, schedules). */
  | 'first-party'
  /**
   * Shared-agent visitor conversation the share does not grant device access
   * (`shareConfig.deviceAccess`) — DENY device tools. The run executes under
   * the creator's identity, so device access would hand the visitor the
   * creator's machines; hetero agents are refused, native device tools
   * degrade to plain chat.
   */
  | 'share-visitor'
  /**
   * Shared-agent visitor the creator explicitly granted the Agent's execution
   * environment (`shareConfig.deviceAccess` = `contacts` with the visitor in the
   * address book, or `allowlist` with the visitor also listed). The device is still the Agent's configured one; the
   * visitor never picks it.
   */
  | 'share-visitor-granted';

export interface DeviceAccessPolicyInput {
  /**
   * Present when the run serves a shared-agent visitor (share gate present);
   * `canUseDevice` is the share's device grant resolved for this visitor.
   */
  shareVisitor?: { canUseDevice: boolean };
}

export interface DeviceAccessPolicyOutput {
  canUseDevice: boolean;
  reason: DeviceAccessReason;
}

/**
 * Decide whether device tools (`local-system`, `remote-device`) can be used
 * for the current turn. Pure function — the only authoritative place that
 * answers "is this caller allowed to touch the account's machines?".
 *
 * Downstream consumers (`AgentToolsEngine` enable gates, `RemoteDeviceManifest`
 * system-prompt injection, audit log) read `canUseDevice` only — they MUST
 * NOT re-derive the answer themselves, so adding new rules only changes this
 * resolver.
 */
export const resolveDeviceAccessPolicy = (
  input: DeviceAccessPolicyInput,
): DeviceAccessPolicyOutput => {
  const { shareVisitor } = input;

  // A share visitor reaches the creator's devices only through the share's own
  // grant, regardless of how the request arrived.
  if (shareVisitor) {
    return shareVisitor.canUseDevice
      ? { canUseDevice: true, reason: 'share-visitor-granted' }
      : { canUseDevice: false, reason: 'share-visitor' };
  }

  return { canUseDevice: true, reason: 'first-party' };
};
