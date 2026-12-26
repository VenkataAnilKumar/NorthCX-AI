import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ShellPullRequestLinking } from './pullRequestLinking';
import { registerShellWorks, type ShellWorkScanRecord } from './shellWorkRegistration';

/** A claude-code Bash row: its stdout + stderr arrive as the message body. */
const bashRow = (id: string, command: string, content: string): ShellWorkScanRecord => ({
  apiName: 'Bash',
  arguments: JSON.stringify({ command }),
  content,
  id,
  identifier: 'claude-code',
  toolCallId: `call-${id}`,
});

const PUSH_OUTPUT = [
  'To github.com:northcx/northcx.git',
  '   031bf96..f6b1c2a  feat/x -> feat/x',
].join('\n');

const createWorkModel = () =>
  ({
    registerExternal: vi.fn(async (params: { resourceId: string }) => ({ id: params.resourceId })),
    registerShellGithubResult: vi.fn(async () => ({ id: 'wk-gh' })),
  }) as any;

const createLinking = (overrides: Partial<ShellPullRequestLinking> = {}) => ({
  listTopicPullRequestIds: vi.fn(async () => ['northcx/northcx#12']),
  ...overrides,
});

const scan = (
  records: ShellWorkScanRecord[],
  workModel: any,
  pullRequestLinking?: ShellPullRequestLinking,
) =>
  registerShellWorks({
    cumulativeCost: null,
    cumulativeUsage: null,
    operationId: 'op-1',
    pullRequestLinking,
    records,
    topicId: 'topic-1',
    workModel,
  });

describe('registerShellWorks · pull request linking', () => {
  beforeEach(() => vi.clearAllMocks());

  it('leaves pushes and lifecycle commands alone while the lab is off', async () => {
    const workModel = createWorkModel();

    await scan(
      [bashRow('m1', 'git push', PUSH_OUTPUT), bashRow('m2', 'gh pr merge 12 --squash', '')],
      workModel,
    );

    expect(workModel.registerExternal).not.toHaveBeenCalled();
    // The gh scanner still runs, exactly as before: no lifecycle option.
    expect(workModel.registerShellGithubResult).toHaveBeenCalledTimes(1);
    expect(workModel.registerShellGithubResult.mock.calls[0]).toHaveLength(1);
  });

  it('passes the lifecycle option and the topic pull requests to the gh scanner', async () => {
    const workModel = createWorkModel();
    const linking = createLinking();

    await scan([bashRow('m1', 'gh pr merge 12 --squash', '')], workModel, linking);

    expect(workModel.registerShellGithubResult).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ command: 'gh pr merge 12 --squash' }),
      }),
      { pullRequestLifecycle: true, topicPullRequests: ['northcx/northcx#12'] },
    );
    expect(workModel.registerShellGithubResult.mock.calls[0][0]).not.toHaveProperty('transcript');
  });

  it('only reads the topic pull requests for a bare ready / merge', async () => {
    const workModel = createWorkModel();
    const linking = createLinking();

    await scan(
      [bashRow('m1', `gh pr create --title t`, 'https://github.com/a/b/pull/1')],
      workModel,
      linking,
    );

    expect(linking.listTopicPullRequestIds).not.toHaveBeenCalled();
    expect(workModel.registerShellGithubResult).toHaveBeenCalledWith(expect.anything(), {
      pullRequestLifecycle: true,
      topicPullRequests: [],
    });
  });
});
