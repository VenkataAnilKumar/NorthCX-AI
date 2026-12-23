import { describe, expect, it } from 'vitest';

import { SidebarTabKey } from '@/store/global/initialState';

import { getActiveTabKey } from './useActiveTabKey';

describe('getActiveTabKey', () => {
  it.each([
    ['/', SidebarTabKey.Home],
    ['/tasks', SidebarTabKey.Tasks],
    ['/goals', SidebarTabKey.Goals],
    ['/resource/library', SidebarTabKey.Resource],
    ['/settings/profile', SidebarTabKey.Setting],
  ])('reads the first segment of personal route %s', (pathname, expected) => {
    expect(getActiveTabKey(pathname)).toBe(expected);
  });

  it.each([
    ['/northcx', SidebarTabKey.Home],
    ['/northcx/', SidebarTabKey.Home],
    ['/northcx/tasks', SidebarTabKey.Tasks],
    ['/northcx/goals', SidebarTabKey.Goals],
    ['/northcx/projects', 'projects'],
    ['/northcx/resource', SidebarTabKey.Resource],
    ['/northcx/image', SidebarTabKey.Image],
    ['/northcx/community/agent', SidebarTabKey.Community],
  ])('skips the workspace slug in %s', (pathname, expected) => {
    expect(getActiveTabKey(pathname)).toBe(expected);
  });

  it.each([
    ['/task/T-1', SidebarTabKey.Tasks],
    ['/northcx/task/T-1', SidebarTabKey.Tasks],
    ['/goal/goal_1', SidebarTabKey.Goals],
    ['/northcx/project/proj_1/tasks', 'projects'],
    ['/video', SidebarTabKey.Image],
    ['/northcx/music', SidebarTabKey.Image],
  ])('maps detail and sibling route %s to its sidebar tab', (pathname, expected) => {
    expect(getActiveTabKey(pathname)).toBe(expected);
  });
});
