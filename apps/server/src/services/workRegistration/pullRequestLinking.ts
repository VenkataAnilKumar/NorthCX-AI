import type { WorkModel } from '@/database/models/work';

/**
 * What the shell Work scan needs to tie pull requests to a topic beyond
 * `gh pr create|edit`: numbered `gh pr ready|merge` runs. A scan without it (a
 * share visitor's run, fenced off from the creator's topics) registers only
 * what the commands name.
 */
export interface ShellPullRequestLinking {
  /** `owner/repo#n` of every pull request already linked to the topic. */
  listTopicPullRequestIds: () => Promise<string[]>;
}

export const createShellPullRequestLinking = (params: {
  topicId: string;
  workModel: WorkModel;
}): ShellPullRequestLinking => ({
  // Read per command, never cached for the scan: an earlier record of the same
  // run may just have linked the PR a later bare `gh pr merge <n>` names.
  listTopicPullRequestIds: async () =>
    (await params.workModel.listTopicPullRequests(params.topicId)).map((item) => item.identifier),
});
