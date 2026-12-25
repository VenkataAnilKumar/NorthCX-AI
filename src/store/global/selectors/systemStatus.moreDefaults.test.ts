import { describe, expect, it } from 'vitest';

import {
  applyChannelsHiddenByDefault,
  applySkillsAndMemoryInMoreByDefault,
  CHANNELS_HIDDEN_BY_DEFAULT,
  MEMORY_IN_MORE_BY_DEFAULT,
  setSidebarSectionHidden,
  SKILLS_IN_MORE_BY_DEFAULT,
} from './systemStatus';

// Sidebar entries that start hidden or in "More": each default moves a stored list once,
// and its marker keeps a later choice to show the entry from being undone.
describe('sidebar hidden-by-default migrations', () => {
  // Channels start hidden; a list saved before that rule hides them once, and the marker
  // keeps a later "show Channels" from being undone.
  describe('applyChannelsHiddenByDefault', () => {
    it('hides Channels in a list saved before the rule, including an empty one', () => {
      expect(applyChannelsHiddenByDefault([])).toEqual(['channels', CHANNELS_HIDDEN_BY_DEFAULT]);
      expect(applyChannelsHiddenByDefault(['recents', 'channels'])).toEqual([
        'recents',
        'channels',
        CHANNELS_HIDDEN_BY_DEFAULT,
      ]);
    });

    it('keeps Channels shown once the user turned them on', () => {
      const shown = ['recents', CHANNELS_HIDDEN_BY_DEFAULT];
      expect(applyChannelsHiddenByDefault(shown)).toBe(shown);
    });

    it('survives showing Channels through the sidebar toggle', () => {
      const hidden = applyChannelsHiddenByDefault([]);
      const shown = setSidebarSectionHidden(hidden, 'channels', false);
      expect(applyChannelsHiddenByDefault(shown)).toEqual([CHANNELS_HIDDEN_BY_DEFAULT]);
    });
  });

  // Skills and Memory start in "More"; a list saved before that moves them there once.
  describe('applySkillsAndMemoryInMoreByDefault', () => {
    it('moves Skills and Memory into "More" in a list saved before the rule', () => {
      expect(applySkillsAndMemoryInMoreByDefault([CHANNELS_HIDDEN_BY_DEFAULT])).toEqual([
        CHANNELS_HIDDEN_BY_DEFAULT,
        'skills',
        SKILLS_IN_MORE_BY_DEFAULT,
        'memories',
        MEMORY_IN_MORE_BY_DEFAULT,
      ]);
    });

    it('keeps an entry the user pinned back to the sidebar', () => {
      const hidden = applySkillsAndMemoryInMoreByDefault([]);
      const pinned = setSidebarSectionHidden(hidden, 'memories', false);
      expect(applySkillsAndMemoryInMoreByDefault(pinned)).toEqual(pinned);
      expect(applySkillsAndMemoryInMoreByDefault(pinned)).not.toContain('memories');
    });
  });
});
