// @vitest-environment node
import { agentShareWorkAccessScope, type RegisterExternalWorkParams } from '@northcx/types';
import { and, eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { works } from '../../../schemas';
import { WorkModel } from '..';
import {
  cleanupWorkTestData,
  expectExternalSummaryItem,
  seedWorkTestData,
  serverDB,
  topicId,
  userId,
} from './_fixtures';

beforeEach(seedWorkTestData);
afterEach(cleanupWorkTestData);

describe('WorkModel · github', () => {
  it('keeps one Work per share scope for the same external resource', async () => {
    // GitHub/Linear resource ids are stable across runs, so the creator and a
    // share visitor (both running as the creator) can register the same issue.
    const issue = (toolCallId: string): RegisterExternalWorkParams => ({
      changeType: 'updated',
      identifier: 'northcx/northcx#77',
      patchFields: ['identifier', 'title'],
      resourceId: 'northcx/northcx#77',
      resourceType: 'github_issue',
      title: 'Shared issue',
      toolCallId,
      toolIdentifier: 'github',
      toolName: 'get_issue',
      topicId,
    });
    const visitorScope = (visitorTopicId: string) =>
      agentShareWorkAccessScope({
        shareId: 'share-github',
        topicId: visitorTopicId,
        visitorUserId: 'visitor-github',
      });

    const creator = new WorkModel(serverDB, userId);
    const visitorA = new WorkModel(serverDB, userId, undefined, visitorScope('visitor-topic-a'));
    const visitorB = new WorkModel(serverDB, userId, undefined, visitorScope('visitor-topic-b'));

    const register = async (model: WorkModel, toolCallId: string) => {
      const work = await model.registerExternal(issue(toolCallId));
      if (!work) throw new Error(`expected a Work for ${toolCallId}`);
      return work;
    };

    const creatorWork = await register(creator, 'call-creator');
    const visitorWork = await register(visitorA, 'call-visitor-a');
    const otherVisitorWork = await register(visitorB, 'call-visitor-b');
    // A repeat in the same scope still dedupes onto that scope's row.
    const visitorRepeat = await register(visitorA, 'call-visitor-a-2');

    expect(new Set([creatorWork.id, visitorWork.id, otherVisitorWork.id]).size).toBe(3);
    expect(visitorRepeat.id).toBe(visitorWork.id);
    expect(await visitorA.listVersions(visitorWork.id)).toHaveLength(2);

    const rows = await serverDB
      .select({ id: works.id, metadata: works.metadata })
      .from(works)
      .where(
        and(eq(works.resourceType, 'github_issue'), eq(works.resourceId, 'northcx/northcx#77')),
      );
    expect(rows).toHaveLength(3);
    expect(rows.find((row) => row.id === creatorWork.id)?.metadata).toBeNull();
  });

  it('registers GitHub works from gh commands in a shell', async () => {
    const workModel = new WorkModel(serverDB, userId);

    const created = await workModel.registerShellGithubResult({
      toolIdentifier: 'codex',
      data: {
        command:
          'gh issue create -R northcx-biz/northcx-cloud --title "CLI Issue" --body "created from the shell"',
        exitCode: 0,
        output: 'https://github.com/northcx-biz/northcx-cloud/issues/952\n',
      },
      rootOperationId: 'op-github-cli-create',
      toolCallId: 'tool-call-github-cli-create',
      toolName: 'runCommand',
      topicId,
    });

    expect(created).toMatchObject({
      description: 'created from the shell',
      resourceId: 'northcx-biz/northcx-cloud#952',
      resourceType: 'github_issue',
      title: 'CLI Issue',
      type: 'external',
    });

    // Chained commands: the trailing stdout URL identifies the edited entity.
    const edited = await workModel.registerShellGithubResult({
      toolIdentifier: 'codex',
      data: {
        command:
          'git status && gh issue edit 952 -R northcx-biz/northcx-cloud --body "updated body"',
        exitCode: 0,
        output: 'On branch main\nhttps://github.com/northcx-biz/northcx-cloud/issues/952\n',
      },
      rootOperationId: 'op-github-cli-edit',
      toolCallId: 'tool-call-github-cli-edit',
      toolName: 'runCommand',
      topicId,
    });
    expect(edited?.id).toBe(created?.id);

    const versions = await workModel.listVersions(created!.id);
    expect(versions.map((item) => item.version)).toEqual([2, 1]);
    // Patch merge keeps the create-time title/status while applying the new body.
    expect(versions[0]).toMatchObject({
      changeType: 'updated',
      content: 'updated body',
      description: 'updated body',
      identifier: 'northcx-biz/northcx-cloud#952',
      status: 'open',
      title: 'CLI Issue',
      url: 'https://github.com/northcx-biz/northcx-cloud/issues/952',
    });

    const pullRequest = await workModel.registerShellGithubResult({
      toolIdentifier: 'codex',
      data: {
        command:
          'gh pr create -R northcx-biz/northcx-cloud --title "CLI PR" --body "pr body" --base main --head feat/cli --draft',
        exitCode: 0,
        output: 'https://github.com/northcx-biz/northcx-cloud/pull/953\n',
      },
      toolCallId: 'tool-call-github-cli-pr',
      toolName: 'runCommand',
      topicId,
    });
    expect(pullRequest).toMatchObject({
      description: 'pr body',
      resourceId: 'northcx-biz/northcx-cloud#953',
      resourceType: 'github_pull_request',
      title: 'CLI PR',
    });
    const [pullRequestVersion] = await workModel.listVersions(pullRequest!.id);
    expect(pullRequestVersion).toMatchObject({
      content: 'pr body',
      status: 'draft',
      title: 'CLI PR',
    });

    // Failed commands, read-only subcommands, and non-gh commands are skipped.
    const failed = await workModel.registerShellGithubResult({
      toolIdentifier: 'codex',
      data: {
        command: 'gh issue create -R northcx-biz/northcx-cloud --title X',
        exitCode: 1,
        output: 'GraphQL: Resource not accessible',
      },
      toolCallId: 'tool-call-github-cli-failed',
      toolName: 'runCommand',
      topicId,
    });
    const readOnly = await workModel.registerShellGithubResult({
      toolIdentifier: 'codex',
      data: {
        command: 'gh issue view 952 -R northcx-biz/northcx-cloud',
        exitCode: 0,
        output: 'CLI Issue #952\nhttps://github.com/northcx-biz/northcx-cloud/issues/952',
      },
      toolCallId: 'tool-call-github-cli-view',
      toolName: 'runCommand',
      topicId,
    });
    const nonGh = await workModel.registerShellGithubResult({
      toolIdentifier: 'codex',
      data: { command: 'git push origin main', exitCode: 0, output: 'Everything up-to-date' },
      toolCallId: 'tool-call-github-cli-git',
      toolName: 'runCommand',
      topicId,
    });
    expect(failed).toBeNull();
    expect(readOnly).toBeNull();
    expect(nonGh).toBeNull();

    const workRows = await serverDB.select().from(works).where(eq(works.type, 'external'));
    expect(workRows).toHaveLength(2);
  });

  it('keeps the PR branches captured at create across edits that do not name them', async () => {
    const workModel = new WorkModel(serverDB, userId);
    const gh = (command: string, toolCallId: string, rootOperationId: string) =>
      workModel.registerShellGithubResult({
        toolIdentifier: 'codex',
        data: { command, exitCode: 0, output: 'https://github.com/northcx/northcx/pull/31\n' },
        rootOperationId,
        toolCallId,
        toolName: 'runCommand',
        topicId,
      });

    const created = await gh(
      'gh pr create --repo northcx/northcx --head feat/branch-card --base canary --title "Branch card" --body-file /tmp/body.md',
      'tool-call-pr-branch-create',
      'op-pr-branch-create',
    );
    await gh(
      'gh pr edit 31 --repo northcx/northcx --title "Branch card, retitled"',
      'tool-call-pr-branch-retitle',
      'op-pr-branch-retitle',
    );
    await gh(
      'gh pr edit 31 --repo northcx/northcx --base main',
      'tool-call-pr-branch-retarget',
      'op-pr-branch-retarget',
    );

    const versions = await workModel.listVersions(created!.id);
    expect(versions.map((item) => [item.version, item.metadata])).toEqual([
      [3, { baseBranch: 'main', headBranch: 'feat/branch-card', pullRequestLink: 'command' }],
      [2, { baseBranch: 'canary', headBranch: 'feat/branch-card', pullRequestLink: 'command' }],
      [1, { baseBranch: 'canary', headBranch: 'feat/branch-card', pullRequestLink: 'command' }],
    ]);

    // Summary cards render the current version, so an older message's card
    // shows the latest branches too.
    const byOperation = await workModel.listSummariesByRootOperations({
      rootOperationIds: ['op-pr-branch-retitle'],
    });
    const summary = expectExternalSummaryItem(byOperation['op-pr-branch-retitle']?.[0]);
    expect(summary.event.metadata).toEqual({
      baseBranch: 'main',
      headBranch: 'feat/branch-card',
      pullRequestLink: 'command',
    });
  });
});
