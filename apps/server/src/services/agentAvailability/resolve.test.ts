import { describe, expect, it } from 'vitest';

import { resolveAgentAvailability } from './resolve';

const spent = { exhausted: true, resetsAt: 1_060_000 };

describe('resolveAgentAvailability', () => {
  it('reads a cloud agent with nothing running as online', () => {
    expect(resolveAgentAvailability({})).toEqual({ status: 'online' });
  });

  it('reads a connected device with nothing running as idle', () => {
    expect(resolveAgentAvailability({ device: { online: true }, deviceId: 'd1' }).status).toBe(
      'idle',
    );
  });

  it.each([
    [undefined, 'offline'],
    ['failed', 'offline'],
    ['suspended', 'sleeping'],
    ['suspending', 'sleeping'],
    ['waking', 'waking'],
    ['pending', 'waking'],
  ] as const)('reads a disconnected device in phase %s as %s', (managedPhase, status) => {
    expect(
      resolveAgentAvailability({
        device: { managedPhase, online: false },
        deviceId: 'd1',
      }).status,
    ).toBe(status);
  });

  it('reads a device missing from the pool as offline', () => {
    expect(resolveAgentAvailability({ deviceId: 'd1' }).status).toBe('offline');
  });

  it('reads an agent out of quota as off duty', () => {
    expect(resolveAgentAvailability({ quota: spent })).toEqual({
      resetsAt: 1_060_000,
      status: 'offDuty',
    });
  });

  it('does not rule off duty in when the quota could not be read', () => {
    expect(resolveAgentAvailability({}).status).toBe('online');
  });

  it('lets an offline device hide the quota', () => {
    expect(resolveAgentAvailability({ deviceId: 'd1', quota: spent }).status).toBe('offline');
  });
});
