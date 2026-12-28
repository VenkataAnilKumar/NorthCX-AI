import { describe, expect, it } from 'vitest';

import { hasNamesakeDevice, resolveDeviceGroupName } from './resolveDeviceGroup';

describe('resolveDeviceGroupName', () => {
  it('keeps the synthetic group title (e.g. favorites) instead of the unknown label', () => {
    expect(resolveDeviceGroupName({ title: 'Favorites', unknownLabel: 'Unknown device' })).toBe(
      'Favorites',
    );
  });

  it('prefers the friendly name, then the hostname', () => {
    expect(
      resolveDeviceGroupName({ friendlyName: 'Mac', hostname: 'macbook-test', unknownLabel: 'x' }),
    ).toBe('Mac');
    expect(resolveDeviceGroupName({ hostname: 'macbook-test', unknownLabel: 'x' })).toBe(
      'macbook-test',
    );
    expect(resolveDeviceGroupName({ unknownLabel: 'Unknown device' })).toBe('Unknown device');
  });
});

describe('hasNamesakeDevice', () => {
  const devices = [
    { deviceId: 'laptop', friendlyName: null, hostname: 'mocha-laptop' },
    { deviceId: 'laptop-ws', friendlyName: null, hostname: 'mocha-laptop' },
    { deviceId: 'studio', friendlyName: 'Studio', hostname: 'mocha-laptop' },
  ];

  it('finds another device shown under the same name', () => {
    expect(hasNamesakeDevice({ devices, name: 'mocha-laptop', ownIds: ['laptop'] })).toBe(true);
  });

  it("ignores this machine's own identities and devices shown under another name", () => {
    expect(
      hasNamesakeDevice({
        devices,
        name: 'mocha-laptop',
        ownIds: ['laptop', 'laptop-ws'],
      }),
    ).toBe(false);
  });
});
