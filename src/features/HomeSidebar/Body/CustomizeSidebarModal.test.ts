import { describe, expect, it } from 'vitest';

import { getAvailableSidebarItems, getSortableSidebarItemIds } from './CustomizeSidebarModal';

describe('CustomizeSidebarModal', () => {
  it.each(['dashboard', 'project'])('no longer offers %s as a sidebar item', (id) => {
    expect(getSortableSidebarItemIds(false).has(id)).toBe(false);
    expect(getSortableSidebarItemIds(true).has(id)).toBe(false);
  });

  it('offers only what can be moved: the pinned rows and retired entries are not listed', () => {
    const ids = getSortableSidebarItemIds(false);
    for (const id of ['tasks', 'resource', 'image', 'skills', 'memories'])
      expect(ids.has(id)).toBe(false);
  });

  it('offers the Marketplace only while the market is on', () => {
    expect(getSortableSidebarItemIds(false).has('community')).toBe(false);
    expect(getSortableSidebarItemIds(false, { showMarket: true }).has('community')).toBe(true);
  });

  it('offers Channels, hideable, only while Channels are enabled', () => {
    expect(getSortableSidebarItemIds(false).has('channels')).toBe(false);
    expect(getSortableSidebarItemIds(false, { channelsEnabled: true }).has('channels')).toBe(true);
    expect(getSortableSidebarItemIds(true, { channelsEnabled: true }).has('channels')).toBe(true);

    const channels = getAvailableSidebarItems(true, { channelsEnabled: true }).find(
      (item) => item.id === 'channels',
    );
    expect(channels).toMatchObject({ labelKey: 'title', labelNs: 'channel' });
    expect(channels?.alwaysVisible).toBeUndefined();
  });
});
