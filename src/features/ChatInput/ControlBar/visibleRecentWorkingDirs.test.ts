import { describe, expect, it } from 'vitest';

import { visibleRecentWorkingDirs } from './visibleRecentWorkingDirs';

const repo = { path: '/Users/me/code/northcx', repoType: 'git' as const };
const channelWorktree = {
  path: '/Users/me/.northcx/worktrees/lobot-mobile-380e93a2/northcx-channel-5db9-cht_x-8f1d7f8a',
};
const topicWorktree = {
  path: 'C:\\Users\\me\\.northcx\\worktrees\\northcx-1a2b3c4d\\northcx-202610020308-quiet-hill',
};

describe('visibleRecentWorkingDirs', () => {
  it('hides worktrees under ~/.northcx/worktrees and keeps other directories', () => {
    expect(visibleRecentWorkingDirs([channelWorktree, repo, topicWorktree])).toEqual([repo]);
  });

  it('keeps the selected directory listed even when it is such a worktree', () => {
    expect(
      visibleRecentWorkingDirs([channelWorktree, repo, topicWorktree], channelWorktree.path),
    ).toEqual([channelWorktree, repo]);
  });
});
