import { describe, expect, it } from 'vitest';

import { resolveDeviceAccessPolicy } from './deviceAccessPolicy';

describe('resolveDeviceAccessPolicy', () => {
  it("grants device access to the account's own run", () => {
    expect(resolveDeviceAccessPolicy({})).toEqual({ canUseDevice: true, reason: 'first-party' });
  });

  it('follows the grant of the share for a visitor', () => {
    expect(resolveDeviceAccessPolicy({ shareVisitor: { canUseDevice: false } })).toEqual({
      canUseDevice: false,
      reason: 'share-visitor',
    });
    expect(resolveDeviceAccessPolicy({ shareVisitor: { canUseDevice: true } })).toEqual({
      canUseDevice: true,
      reason: 'share-visitor-granted',
    });
  });
});
