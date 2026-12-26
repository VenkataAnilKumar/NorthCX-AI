import { beforeEach, describe, expect, it, vi } from 'vitest';

import type * as ConversationResourceGuard from '@/server/routers/lambda/_helpers/conversationResourceGuard';

import {
  type DeviceReportedPullRequest,
  linkPushedPullRequests,
  listLinkedTopicPullRequests,
  listLinkedTopicsPullRequests,
} from './topicPullRequests';

const { createConversationViewFilter } = vi.hoisted(() => ({
  createConversationViewFilter: vi.fn(),
}));

vi.mock('@/server/routers/lambda/_helpers/conversationResourceGuard', async (importOriginal) => ({
  ...(await importOriginal<typeof ConversationResourceGuard>()),
  createConversationViewFilter,
}));

/** A view filter that refuses the topics in `hidden`. */
const viewFilterHiding =
  (...hidden: string[]) =>
  async () =>
  (ref: { topic?: { id?: string } | null; topicId?: string | null }) =>
    !hidden.includes(ref.topic?.id ?? ref.topicId ?? '');

beforeEach(() => {
  createConversationViewFilter.mockReset().mockImplementation(viewFilterHiding());
});

const db = {} as any;
const topicModelWith = (pullRequests?: unknown, visibleTopics: Record<string, unknown>[] = []) => {
  const topics = [{ id: 't1', metadata: pullRequests ? { pullRequests } : {} }, ...visibleTopics];
  return {
    findByIds: vi.fn(async (ids: string[]) =>
      topics.filter((topic) => ids.includes(topic.id as string)),
    ),
  } as any;
};

/** A Work model whose `byTopic` map lists each topic's PR Work rows. */
const workModelWith = (byTopic: Record<string, unknown[]>) =>
  ({
    listTopicsPullRequests: vi.fn(
      async (ids: string[]) =>
        new Map(ids.flatMap((id) => (byTopic[id] ? [[id, byTopic[id]] as const] : []))),
    ),
  }) as any;

const workItem = (number: number, repoFullName = 'northcx/northcx') => ({
  identifier: `${repoFullName}#${number}`,
  linkedAt: new Date('2026-11-17T00:00:00Z'),
  number,
  repoFullName,
  source: 'created',
  status: 'open',
  title: `PR ${number}`,
  url: `https://github.com/${repoFullName}/pull/${number}`,
  workId: `wk-${number}`,
});

describe('listLinkedTopicPullRequests', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads nothing for a topic the viewer cannot view', async () => {
    createConversationViewFilter.mockImplementation(viewFilterHiding('t1'));
    const workModel = workModelWith({ t1: [workItem(1)] });

    const items = await listLinkedTopicPullRequests({
      db,
      topicId: 't1',
      topicModel: topicModelWith(),
      userId: 'u1',
      workModel,
      workspaceId: 'ws1',
    });

    expect(items).toEqual([]);
    expect(workModel.listTopicsPullRequests).not.toHaveBeenCalled();
    expect(createConversationViewFilter).toHaveBeenCalledWith(
      { db, userId: 'u1', workspaceId: 'ws1' },
      [expect.objectContaining({ topic: expect.objectContaining({ id: 't1' }) })],
    );
  });

  it('adds the topic links, hides removed PRs, and keeps the latest link first', async () => {
    const workModel = workModelWith({ t1: [workItem(1), workItem(2)] });
    const topicModel = topicModelWith({
      dismissed: ['NorthCX/northcx#2'],
      links: [
        {
          headRefName: 'feat/own',
          identifier: 'northcx/northcx#7',
          linkedAt: '2026-11-18T00:00:00Z',
          source: 'branch',
          url: 'https://github.com/northcx/northcx/pull/7',
          vouched: false,
        },
        // Already a Work row: the Work wins.
        {
          identifier: 'northcx/northcx#1',
          linkedAt: '2026-11-19T00:00:00Z',
          source: 'manual',
          url: 'https://github.com/northcx/northcx/pull/1',
          vouched: true,
        },
      ],
    });

    const items = await listLinkedTopicPullRequests({
      db,
      topicId: 't1',
      topicModel,
      userId: 'u1',
      workModel,
    });

    expect(items.map((item) => [item.identifier, item.source, item.vouched])).toEqual([
      ['northcx/northcx#7', 'branch', false],
      ['northcx/northcx#1', 'created', true],
    ]);
    expect(items[0]).toMatchObject({ headBranch: 'feat/own', workId: null });
  });

  it('skips the scm lookup for a topic without pull requests', async () => {
    const workModel = workModelWith({});

    expect(
      await listLinkedTopicPullRequests({
        db,
        topicId: 't1',
        topicModel: topicModelWith(),
        userId: 'u1',
        workModel,
      }),
    ).toEqual([]);
  });
});

describe('listLinkedTopicsPullRequests', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads many topics at once and leaves out topics the viewer cannot see', async () => {
    createConversationViewFilter.mockImplementation(viewFilterHiding('hidden'));
    const topicModel = topicModelWith(undefined, [
      { agentId: 'agt-1', id: 't2', metadata: {}, title: 'Second' },
      { id: 'hidden', metadata: {} },
    ]);
    const workModel = workModelWith({
      hidden: [workItem(9)],
      t1: [workItem(1)],
      t2: [workItem(1), workItem(2)],
    });

    const byTopic = await listLinkedTopicsPullRequests({
      db,
      topicIds: ['t1', 't2', 'hidden', 't1'],
      topicModel,
      userId: 'u1',
      workModel,
    });

    expect(workModel.listTopicsPullRequests).toHaveBeenCalledWith(['t1', 't2']);
    expect([...byTopic.keys()]).toEqual(['t1', 't2']);
    expect(topicModel.findByIds).toHaveBeenCalledTimes(1);
    expect(byTopic.get('t1')?.map((item) => item.number)).toEqual([1]);
    expect(byTopic.get('t2')?.map((item) => item.number)).toEqual([1, 2]);
  });

  it('reads nothing for an empty list', async () => {
    const topicModel = topicModelWith();
    expect(
      (
        await listLinkedTopicsPullRequests({
          db,
          topicIds: [],
          topicModel,
          userId: 'u1',
          workModel: workModelWith({}),
        })
      ).size,
    ).toBe(0);
    expect(topicModel.findByIds).not.toHaveBeenCalled();
  });
});

describe('linkPushedPullRequests', () => {
  const pushRow = {
    apiName: 'Bash',
    arguments: JSON.stringify({ command: 'git push origin HEAD' }),
    content: 'To github.com:northcx/northcx.git\n   031bf96..f6b1c2a  local -> feat/x',
    id: 'msg-push',
    identifier: 'claude-code',
    toolCallId: 'toolu_1',
  };

  const createModels = (row: Record<string, unknown> | null = pushRow) => ({
    messageModel: {
      findToolMessageIdByToolCallId: vi.fn(async () => (row ? row.id : null)),
      listMessagePluginsByIds: vi.fn(async () => (row ? [row] : [])),
    } as any,
    workModel: { registerExternal: vi.fn(async () => ({ id: 'wk' })) } as any,
  });

  const devicePR = {
    headRefName: 'feat/x',
    isDraft: false,
    number: 12,
    state: 'OPEN',
    title: 'Feat X',
    url: 'https://github.com/northcx/northcx/pull/12',
  };

  const link = (
    models: ReturnType<typeof createModels>,
    devicePullRequests: DeviceReportedPullRequest[] = [devicePR],
  ) =>
    linkPushedPullRequests({
      devicePullRequests,
      toolCallId: 'toolu_1',
      topicId: 't1',
      ...models,
    });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('accepts the device answer only for the pushed repository and branch', async () => {
    const models = createModels();

    const result = await link(models, [
      devicePR,
      { ...devicePR, number: 13, url: 'https://github.com/someone/else/pull/13' },
      {
        ...devicePR,
        headRefName: 'main',
        number: 14,
        url: 'https://github.com/northcx/northcx/pull/14',
      },
      { ...devicePR, number: 15, url: 'https://github.com/northcx/northcx/pull/99' },
    ]);

    expect(result).toEqual({ linked: ['northcx/northcx#12'], status: 'linked' });
    expect(models.workModel.registerExternal).toHaveBeenCalledTimes(1);
    expect(models.workModel.registerExternal).toHaveBeenCalledWith(
      expect.objectContaining({
        changeType: 'updated',
        messageId: 'msg-push',
        metadata: { headBranch: 'feat/x', pullRequestLink: 'push' },
        patchFields: ['identifier', 'url', 'title', 'status'],
        resourceId: 'northcx/northcx#12',
        status: 'open',
        toolCallId: 'toolu_1#push-link',
        toolIdentifier: 'claude-code',
        toolName: 'Bash',
        topicId: 't1',
      }),
    );
  });

  it('accepts a fork PR whose head repository is the push destination', async () => {
    const models = createModels({
      ...pushRow,
      content: 'To github.com:contributor/northcx.git\n   031bf96..f6b1c2a  local -> feat/x',
    });

    const result = await link(models, [
      { ...devicePR, headRepoFullName: 'contributor/northcx' },
      // A same-named branch in a stranger's fork was not this push.
      {
        ...devicePR,
        headRepoFullName: 'stranger/northcx',
        number: 13,
        url: 'https://github.com/northcx/northcx/pull/13',
      },
    ]);

    expect(result).toEqual({ linked: ['northcx/northcx#12'], status: 'linked' });
  });

  it('asks the client to retry while the push is not persisted yet', async () => {
    expect(await link(createModels(null))).toEqual({ status: 'pending' });
    expect(await link(createModels({ ...pushRow, content: '' }))).toEqual({ status: 'pending' });
  });

  it('refuses a call that was not a push', async () => {
    const models = createModels({
      ...pushRow,
      arguments: JSON.stringify({ command: 'gh pr view 12' }),
      content: 'title: Feat X',
    });

    expect(await link(models)).toEqual({ status: 'skipped' });
    expect(models.workModel.registerExternal).not.toHaveBeenCalled();
  });
});
