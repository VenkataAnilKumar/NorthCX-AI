import { describe, expect, it } from 'vitest';

import { resolveFailedRunStatus } from './failedRunStatus';

describe('resolveFailedRunStatus', () => {
  it.each([
    'DEVICE_OFFLINE',
    'The device this agent is bound to is no longer registered with the connection service. Reconnect the device, or bind this agent to another online device.',
  ])('reads %s as a device that is offline', (error) => {
    expect(resolveFailedRunStatus(error)).toBe('device_offline');
  });

  it.each([
    "You've hit your session limit · resets 4:30am (Asia/Shanghai)",
    "You've hit your usage limit. Upgrade to Pro or try again at 5:00 PM (America/New_York).",
  ])('reads %s as a usage limit', (error) => {
    expect(resolveFailedRunStatus(error)).toBe('quota_limited');
  });

  it.each([
    '{"error":"TIMEOUT","success":false}',
    "Server discarded the agent's output (operation-not-running): this run is no longer the topic's active operation, so nothing it produced was saved",
    '{"error":"DEVICE_GATEWAY_ERROR","success":false}',
    'fetch failed: ECONNRESET',
    'ProviderStreamInterrupted',
  ])('reads %s as a fault a retry can fix', (error) => {
    expect(resolveFailedRunStatus(error)).toBe('transient_failed');
  });

  it.each([
    'Working directory does not exist: /srv/app',
    'Claude Code CLI was not found. Install it and make sure `claude` can be executed.',
    'InvalidProviderAPIKey',
    'GATEWAY_NOT_CONFIGURED',
    'Task canceled',
    '',
    undefined,
  ])('leaves %s as a plain failure', (error) => {
    expect(resolveFailedRunStatus(error)).toBe('failed');
  });
});
