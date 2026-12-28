/**
 * @vitest-environment happy-dom
 */
import { AccordionRoot } from '@lobehub/ui';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import GroupItem from './GroupItem';

const commitAgentDefaultMock = vi.hoisted(() => vi.fn());
const switchTopicMock = vi.hoisted(() => vi.fn());
const routerPushMock = vi.hoisted(() => vi.fn());
const routeParamsMock = vi.hoisted(() => ({ aid: 'agent-1' as string | undefined }));
const agentStoreStateMock = vi.hoisted(() => ({ activeAgentId: 'agent-1' as string | undefined }));
const activeWorkspaceSlugMock = vi.hoisted(() => ({ value: 'northcx' as string | null }));

const subGroupModeMock = vi.hoisted(() => ({ value: 'none' as string }));
const updateSystemStatusMock = vi.hoisted(() => vi.fn());
vi.mock('@/store/global', () => ({
  useGlobalStore: (selector: (state: object) => unknown) =>
    selector({
      status: {
        projectTopicSubGroupModeByGroup: {
          'project:/tmp/x': subGroupModeMock.value,
        },
      },
      updateSystemStatus: updateSystemStatusMock,
    }),
}));

const useFetchDevicesMock = vi.hoisted(() => vi.fn(() => ({})));
const deviceRows = vi.hoisted(() => [
  { deviceId: 'device-2', friendlyName: 'Studio Linux', scope: 'personal' },
  // This desktop (`device-1`) as a workspace device: same machine, own id.
  { deviceId: 'device-1-ws', hostname: 'mocha-laptop', scope: 'workspace' },
  { deviceId: 'device-1', hostname: 'mocha-laptop', scope: 'personal' },
]);
vi.mock('@/store/device', () => ({
  deviceSelectors: { deviceList: (s: { devices: unknown[] }) => s.devices },
  useDeviceStore: (selector: (state: object) => unknown) =>
    selector({
      devices: deviceRows,
      useFetchDevices: useFetchDevicesMock,
    }),
}));

vi.mock('@/features/Workspace/useWorkspaceAwareNavigate', () => ({
  useWorkspaceAwareNavigate: () => routerPushMock,
}));

vi.mock('@/hooks/useEffectiveAgencyConfig', () => ({
  useEffectiveAgencyConfig: () => ({
    agencyConfig: { boundDeviceId: 'device-1' },
    workspaceScoped: false,
  }),
}));

vi.mock('@/store/electron', () => ({
  useElectronStore: (selector: (state: unknown) => unknown) =>
    selector({ gatewayDeviceInfo: { deviceId: 'device-1' } }),
}));

vi.mock('@/helpers/agentWorkingDirectory', () => ({
  resolveTargetDeviceId: () => 'device-1',
}));

vi.mock('react-router', () => ({
  useParams: () => routeParamsMock,
}));

vi.mock('@lobehub/ui', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('~base-ui-stubs')).baseUiStubs,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { directory?: string }) =>
      options?.directory ? `${key}:${options.directory}` : key,
  }),
}));

vi.mock('@/components/RingLoading', () => ({
  default: () => <span />,
}));

vi.mock('@/business/client/hooks/useActiveWorkspaceSlug', () => ({
  useActiveWorkspaceSlug: () => activeWorkspaceSlugMock.value,
}));

vi.mock('@/const/version', () => ({ isDesktop: true }));

vi.mock('@/features/ChatInput/ControlBar/useCommitWorkingDirectory', () => ({
  useCommitWorkingDirectory: () => ({
    commitAgentDefault: commitAgentDefaultMock,
  }),
}));

vi.mock('@/helpers/executionTarget', () => ({
  resolveExecutionTarget: () => 'device',
}));

vi.mock('@/hooks/useQueryRoute', () => ({
  useQueryRoute: () => ({
    push: routerPushMock,
  }),
}));

vi.mock('@/hooks/useActiveLocation', () => ({
  useActiveLocation: () => ({ hash: '', pathname: '/northcx/agent/agent-1/profile', search: '' }),
}));

vi.mock('@/store/agent', () => ({
  getAgentStoreState: () => agentStoreStateMock,
  useAgentStore: (selector: (state: { activeAgentId?: string }) => unknown) =>
    selector(agentStoreStateMock),
}));

vi.mock('@/store/agent/selectors', () => ({
  agentByIdSelectors: {
    getAgencyConfigById: () => () => ({ boundDeviceId: 'device-1' }),
    isAgentHeterogeneousById: () => () => true,
    isWorkspaceAgentById: () => () => false,
  },
  agentSelectors: {
    getAgentConfigById: () => () => undefined,
  },
}));

const updateTopicStatusMock = vi.hoisted(() => vi.fn());
const refreshTopicMock = vi.hoisted(() => vi.fn());
vi.mock('@/business/client/hooks/useActiveWorkspaceId', () => ({
  useActiveWorkspaceId: () => undefined,
}));
vi.mock('@/hooks/usePermission', () => ({ usePermission: () => ({ allowed: true }) }));
vi.mock('@/store/user', () => ({
  useUserStore: (selector: (state: object) => unknown) => selector({}),
}));
vi.mock('@/store/user/selectors', () => ({
  preferenceSelectors: { topicSortBy: () => 'updatedAt' },
  userGeneralSettingsSelectors: { interfaceDensity: () => 'loose' },
  userProfileSelectors: { userId: () => 'user-1' },
}));

vi.mock('@/store/chat', () => {
  const useChatStore = (selector: (state: object) => unknown) => selector({});
  useChatStore.getState = () => ({
    refreshTopic: refreshTopicMock,
    updateTopicStatus: updateTopicStatusMock,
    switchTopic: switchTopicMock,
  });
  return { useChatStore };
});

const pullRequestsByTopicMock = vi.hoisted(() => ({ value: {} as Record<string, unknown[]> }));
const listTopicsPullRequestsMock = vi.hoisted(() =>
  vi.fn(async (ids: string[]) =>
    Object.fromEntries(
      ids.flatMap((id) =>
        pullRequestsByTopicMock.value[id] ? [[id, pullRequestsByTopicMock.value[id]]] : [],
      ),
    ),
  ),
);
vi.mock('@/services/work', () => ({
  workService: { listTopicsPullRequests: listTopicsPullRequestsMock },
}));
vi.mock('@/store/device/gitReview/store', () => ({
  useGitReviewStore: { getState: () => ({ gitPullRequestDetailMap: {} }) },
}));

vi.mock('@/store/chat/selectors', () => ({
  operationSelectors: {
    unreadCompletedCountForTopics: () => () => 0,
    visiblyRunningTopicIds: () => new Set<string>(),
  },
}));

vi.mock('../../List/Item', () => ({
  default: ({ title }: { title: string }) => <div>{title}</div>,
}));

describe('folder topic group', () => {
  beforeEach(() => {
    commitAgentDefaultMock.mockReset();
    switchTopicMock.mockReset();
    routerPushMock.mockReset();
    routeParamsMock.aid = 'agent-1';
    agentStoreStateMock.activeAgentId = 'agent-1';
    activeWorkspaceSlugMock.value = 'northcx';
    subGroupModeMock.value = 'none';
    updateTopicStatusMock.mockReset();
    refreshTopicMock.mockReset();
  });

  it('keeps the sub-group menu for a group without a folder', () => {
    // Without a directory the add-topic actions can't render; the grouping
    // choice must not disappear with them.
    render(
      <AccordionRoot>
        <GroupItem
          expanded
          group={{
            children: [{ id: 't1', title: 'Conversation only' }] as any,
            id: 'no-project',
            title: 'x',
          }}
        />
      </AccordionRoot>,
    );

    expect(screen.queryByRole('button', { name: 'folderGroup.start' })).toBeNull();
    expect(screen.getByRole('button', { name: 'folderGroup.subGroup.title' })).toBeTruthy();
  });

  it('picks a sub-group mode from the row grouping button and remembers it per group', async () => {
    updateSystemStatusMock.mockReset();
    render(
      <AccordionRoot>
        <GroupItem
          expanded
          group={{
            children: [
              { id: 't1', metadata: { boundDeviceId: 'device-1' }, title: 'Topic' },
              { id: 't2', metadata: { boundDeviceId: 'device-2' }, title: 'Other topic' },
            ] as any,
            id: 'project:/tmp/x',
            title: 'x',
          }}
        />
      </AccordionRoot>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'folderGroup.subGroup.title' }));
    fireEvent.click(await screen.findByText('folderGroup.subGroup.byDevice'));

    expect(updateSystemStatusMock).toHaveBeenCalledWith({
      projectTopicSubGroupModeByGroup: { 'project:/tmp/x': 'byDevice' },
    });
  });

  it('sections a folder used on several devices by device when that mode is picked', () => {
    subGroupModeMock.value = 'byDevice';
    render(
      <AccordionRoot defaultValue={['project:/tmp/x']}>
        <GroupItem
          expanded
          group={{
            children: [
              { id: 't1', metadata: { boundDeviceId: 'device-2' }, title: 'Linux topic' },
              { id: 't2', title: 'Loose topic' },
              { id: 't3', metadata: { boundDeviceId: 'device-1' }, title: 'Mac topic' },
            ] as any,
            id: 'project:/tmp/x',
            title: 'x',
          }}
        />
      </AccordionRoot>,
    );

    const order = ['Studio Linux', 'Linux topic', 'mocha-laptop', 'Mac topic'];
    const text = document.body.textContent ?? '';
    order.reduce((from, label) => {
      const at = text.indexOf(label, from);
      expect(at, label).toBeGreaterThanOrEqual(from);
      return at;
    }, 0);
    expect(text.indexOf('groupTitle.byDevice.unknown')).toBeLessThan(text.indexOf('Loose topic'));
    expect(text.indexOf('Mac topic')).toBeLessThan(text.indexOf('groupTitle.byDevice.unknown'));
  });

  it('offers no device grouping for a folder on one device and ignores a stale byDevice choice', async () => {
    subGroupModeMock.value = 'byDevice';
    render(
      <AccordionRoot defaultValue={['project:/tmp/x']}>
        <GroupItem
          expanded
          group={{
            children: [
              { id: 't1', metadata: { workingDirectory: '/tmp/x' }, title: 'Folder topic' },
            ] as any,
            id: 'project:/tmp/x',
            title: '/tmp/x',
          }}
        />
      </AccordionRoot>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'folderGroup.subGroup.title' }));
    expect(await screen.findByText('folderGroup.subGroup.byTime')).toBeTruthy();
    expect(screen.queryByText('folderGroup.subGroup.byDevice')).toBeNull();
    expect(document.body.textContent).not.toContain('groupTitle.byDevice.unknown');
  });

  it("sections a folder by device once it merges this machine's two device identities", () => {
    subGroupModeMock.value = 'byDevice';
    const folder = (id: string, boundDeviceId: string) => ({
      id,
      metadata: { boundDeviceId, workingDirectory: '/tmp/x' },
      title: id,
    });
    render(
      <AccordionRoot defaultValue={['project:/tmp/x']}>
        <GroupItem
          expanded
          group={{
            children: [
              folder('Desktop topic', 'device-1'),
              folder('Shared topic', 'device-1-ws'),
            ] as any,
            id: 'project:/tmp/x',
            title: 'x',
          }}
        />
      </AccordionRoot>,
    );

    const text = document.body.textContent ?? '';
    // Both sections are "mocha-laptop"; the category tells them apart.
    expect(text.match(/mocha-laptop/g)).toHaveLength(2);
    expect(text.indexOf('heteroAgent.executionTarget.local')).toBeLessThan(
      text.indexOf('Desktop topic'),
    );
    expect(text.indexOf('Desktop topic')).toBeLessThan(
      text.indexOf('heteroAgent.executionTarget.workspaceGroup'),
    );
    expect(text.indexOf('heteroAgent.executionTarget.workspaceGroup')).toBeLessThan(
      text.indexOf('Shared topic'),
    );
  });

  it('names the device of a folder that another machine also has', () => {
    render(
      <AccordionRoot>
        <GroupItem
          expanded
          group={{
            children: [
              { id: 't1', metadata: { boundDeviceId: 'device-2', workingDirectory: '/tmp/x' } },
            ] as any,
            deviceId: 'device-2',
            id: 'project:device-2:/tmp/x',
            title: 'x',
          }}
        />
      </AccordionRoot>,
    );

    expect(document.body.textContent).toContain(
      'Studio Linux · heteroAgent.executionTarget.personalGroup',
    );
    expect(useFetchDevicesMock).toHaveBeenCalledWith(true);
  });

  it('skips the device list fetch for a group without a device', () => {
    useFetchDevicesMock.mockClear();
    render(
      <AccordionRoot>
        <GroupItem
          expanded
          group={{
            children: [{ id: 't1', metadata: { workingDirectory: '/tmp/x' } }] as any,
            id: 'project:/tmp/x',
            title: 'x',
          }}
        />
      </AccordionRoot>,
    );

    expect(useFetchDevicesMock).not.toHaveBeenCalled();
  });

  it('archives only this group\'s merged-PR topics from the group "more" menu', async () => {
    const pullRequest = (number: number, status: string) => ({
      identifier: `northcx/northcx#${number}`,
      linkedAt: new Date('2026-11-20T00:00:00Z'),
      number,
      repoFullName: 'northcx/northcx',
      source: 'created',
      status,
      title: null,
      url: null,
      vouched: true,
      workId: `work-${number}`,
    });
    // The PRs come from the topics' Work rows, not a branch snapshot.
    pullRequestsByTopicMock.value = {
      't-done': [pullRequest(2, 'merged')],
      't-merged': [pullRequest(1, 'merged')],
      't-still-open': [pullRequest(4, 'open'), pullRequest(3, 'merged')],
    };
    render(
      <AccordionRoot>
        <GroupItem
          expanded
          group={{
            children: [
              { id: 't-merged', metadata: { workingDirectory: '/tmp/x' }, title: 'Merged' },
              {
                id: 't-done',
                metadata: { workingDirectory: '/tmp/x' },
                status: 'completed',
                title: 'Already done',
              },
              {
                id: 't-still-open',
                metadata: { workingDirectory: '/tmp/x' },
                title: 'One PR still open',
              },
              { id: 't-open', metadata: { workingDirectory: '/tmp/x' }, title: 'Open' },
            ] as any,
            id: 'project:/tmp/x',
            title: '/tmp/x',
          }}
        />
      </AccordionRoot>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'more' }));
    fireEvent.click(await screen.findByText('actions.archiveMergedPullRequests'));

    await waitFor(() => expect(refreshTopicMock).toHaveBeenCalled());
    // Completed topics are not even asked about.
    expect(listTopicsPullRequestsMock).toHaveBeenCalledWith(['t-merged', 't-still-open', 't-open']);
    expect(updateTopicStatusMock).toHaveBeenCalledTimes(1);
    expect(updateTopicStatusMock).toHaveBeenCalledWith({
      status: 'completed',
      topicId: 't-merged',
    });
  });

  it('folds a device section from its header without touching the others', async () => {
    subGroupModeMock.value = 'byDevice';
    render(
      <AccordionRoot defaultValue={['project:/tmp/x']}>
        <GroupItem
          expanded
          group={{
            children: [
              { id: 't1', metadata: { boundDeviceId: 'device-2' }, title: 'Linux topic' },
              { id: 't2', title: 'Loose topic' },
              { id: 't3', metadata: { boundDeviceId: 'device-1' }, title: 'Mac topic' },
            ] as any,
            id: 'project:/tmp/x',
            title: 'x',
          }}
        />
      </AccordionRoot>,
    );

    expect(screen.getByText('Linux topic')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Studio Linux' }));

    await waitFor(() => expect(screen.queryByText('Linux topic')).toBeNull());
    expect(screen.getByText('Loose topic')).toBeTruthy();
  });

  it('preserves the detected route prefix when adding a topic without an active workspace slug', async () => {
    activeWorkspaceSlugMock.value = null;
    commitAgentDefaultMock.mockResolvedValue(undefined);

    render(
      <AccordionRoot>
        <GroupItem
          expanded
          group={{
            children: [],
            id: 'project:/Users/me/project',
            title: 'project',
          }}
        />
      </AccordionRoot>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'folderGroup.start' }));

    await expect.poll(() => routerPushMock.mock.calls.length).toBe(1);
    expect(routerPushMock).toHaveBeenCalledWith('/northcx/agent/agent-1');
  });

  it('falls back to the pathname agent id when route params and store state are unavailable', () => {
    routeParamsMock.aid = undefined;
    agentStoreStateMock.activeAgentId = undefined;

    render(
      <AccordionRoot>
        <GroupItem
          expanded
          group={{
            children: [],
            id: 'project:/Users/me/project',
            title: 'project',
          }}
        />
      </AccordionRoot>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'folderGroup.start' }));

    expect(commitAgentDefaultMock).toHaveBeenCalledWith('/Users/me/project');
  });
});
