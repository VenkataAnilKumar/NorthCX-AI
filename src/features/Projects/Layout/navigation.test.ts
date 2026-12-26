import { describe, expect, it } from 'vitest';

import {
  getProjectAgentPath,
  getProjectDraftPath,
  getProjectHomePath,
  getProjectLibraryPath,
  getProjectSettingsPath,
  getProjectTasksPath,
  getProjectTopicPath,
  isProjectSectionActive,
  resolveProjectSettingsSection,
  toProjectPathname,
} from './navigation';

describe('project workspace navigation', () => {
  it('builds routes for project agents and libraries', () => {
    expect(getProjectAgentPath('agt_1')).toBe('/agent/agt_1');
    expect(getProjectLibraryPath('prj_1', 'kb_1')).toBe('/project/prj_1/library/kb_1');
    expect(getProjectHomePath('prj_1')).toBe('/project/prj_1');
    expect(getProjectTasksPath('prj_1')).toBe('/project/prj_1/tasks');
    expect(getProjectSettingsPath('prj_1', 'members')).toBe('/project/prj_1/settings/members');
  });

  it('builds new and existing conversation routes inside the project', () => {
    expect(getProjectTopicPath('prj_1')).toBe('/project/prj_1/topic');
    expect(getProjectTopicPath('prj_1', 'tpc_1')).toBe('/project/prj_1/topic/tpc_1');
  });
});

describe('resolveProjectSettingsSection', () => {
  it('opens folded-in tabs where their content now lives', () => {
    expect(resolveProjectSettingsSection('directories')).toBe('environments');
  });

  it('keeps current sections unchanged', () => {
    expect(resolveProjectSettingsSection('advanced')).toBe('advanced');
    expect(resolveProjectSettingsSection('members')).toBe('members');
  });
});

describe('isProjectSectionActive', () => {
  it('keeps a section active on its own record pages', () => {
    const section = getProjectTasksPath('prj_1');

    expect(isProjectSectionActive(section, section)).toBe(true);
    expect(isProjectSectionActive(`${section}/T-1`, section)).toBe(true);
  });

  it('does not match a sibling path that only shares the prefix', () => {
    expect(isProjectSectionActive('/project/prj_1/tasks-old', '/project/prj_1/tasks')).toBe(false);
  });
});

describe('toProjectPathname', () => {
  it('drops the workspace slug so section paths compare equal', () => {
    expect(toProjectPathname('/acme/project/prj_1')).toBe('/project/prj_1');
    expect(toProjectPathname('/acme/project/prj_1/tasks')).toBe('/project/prj_1/tasks');
    expect(toProjectPathname('/project/prj_1/topic')).toBe('/project/prj_1/topic');
  });
});

describe('getProjectDraftPath', () => {
  it('carries the agent, the folder and Auto in the route', () => {
    expect(getProjectDraftPath('prj_1', 'agt_1')).toBe('/project/prj_1/topic?agent=agt_1');
    expect(getProjectDraftPath('prj_1', 'agt_1', 'pwd_1', true)).toBe(
      '/project/prj_1/topic?agent=agt_1&dir=pwd_1&auto=1',
    );
  });
});
