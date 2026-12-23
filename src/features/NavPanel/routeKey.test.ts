import { describe, expect, it } from 'vitest';

import { resolveNavPanelKey } from './routeKey';

describe('resolveNavPanelKey', () => {
  it.each([
    ['/', null, 'home'],
    ['/northcx-team', 'northcx-team', 'home'],
    ['/tasks', null, 'home'],
    ['/northcx-team/task/task-1', 'northcx-team', 'home'],
    ['/agent/agent-1', null, 'agent'],
    ['/northcx-team/agent/agent-1', 'northcx-team', 'agent'],
    ['/agent/agent-1/docs', null, 'agent-docs'],
    ['/agent/agent-1/docs/docs-1', null, 'agent-docs'],
    ['/northcx-team/agent/agent-1/docs/docs-1', 'northcx-team', 'agent-docs'],
    // An own skill's page shares the docs sidebar; the profile Skills tab does not.
    ['/agent/agent-1/skills/skl-1', null, 'agent-docs'],
    ['/northcx-team/agent/agent-1/skills/skl-1', 'northcx-team', 'agent-docs'],
    ['/agent/agent-1/skills', null, 'agent'],
    ['/group/group-1', null, 'group'],
    ['/settings/profile', null, 'settings'],
    ['/northcx-team/settings/general', 'northcx-team', 'workspace-settings'],
    ['/northcx-team/community', 'northcx-team', 'discover'],
    // The Marketplace (formerly Community) and its migrated skill/connector pages.
    ['/marketplace', null, 'discover'],
    ['/marketplace/skill/installed', null, 'discover'],
    ['/northcx-team/marketplace/connector', 'northcx-team', 'discover'],
    ['/northcx-team/resource', 'northcx-team', 'resource'],
    // The library gallery keeps the Docs sidebar; one library has its own.
    ['/northcx-team/resource/library', 'northcx-team', 'resource'],
    ['/northcx-team/resource/library/kb-1', 'northcx-team', 'resourceLibrary'],
    ['/resource/library/kb-1/folder', null, 'resourceLibrary'],
    ['/northcx-team/memory', 'northcx-team', 'memory'],
    ['/northcx-team/eval', 'northcx-team', 'eval'],
    ['/northcx-team/eval/bench/benchmark-1', 'northcx-team', 'evalBench'],
    ['/northcx-team/page/page-1', 'northcx-team', 'page'],
    ['/project/project-1', null, 'project'],
    ['/northcx-team/project/project-1/library/kb-1', 'northcx-team', 'project'],
    ['/northcx-team/image', 'northcx-team', 'image'],
    ['/northcx-team/video', 'northcx-team', 'video'],
    // An agent-owned skill's page lists every skill beside it, not the home sidebar.
    ['/skills/skill-1', null, 'skills'],
    ['/northcx-team/skills/skill-1', 'northcx-team', 'skills'],
    // An artboard's own page is full screen; the bare path only redirects.
    ['/artboards/art-1', null, 'fullscreen'],
    ['/northcx-team/artboards/art-1', 'northcx-team', 'fullscreen'],
    ['/artboards', null, 'home'],
  ])('maps %s to %s', (pathname, activeWorkspaceSlug, expected) => {
    expect(resolveNavPanelKey(pathname, activeWorkspaceSlug)).toBe(expected);
  });
});
