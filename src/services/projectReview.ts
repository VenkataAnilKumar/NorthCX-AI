import type { ProjectMemberRole } from '@northcx/types';

import { lambdaClient } from '@/libs/trpc/client';

export type ProjectMemberList = Awaited<
  ReturnType<typeof lambdaClient.projectReview.listMembers.query>
>;
export type ProjectMemberItem = ProjectMemberList['members'][number];

class ProjectReviewService {
  listMembers = (projectId: string) => lambdaClient.projectReview.listMembers.query({ projectId });

  listTransferCandidates = (projectId: string) =>
    lambdaClient.projectReview.listTransferCandidates.query({ projectId });

  removeMember = (projectId: string, userId: string) =>
    lambdaClient.projectReview.removeMember.mutate({ projectId, userId });

  setMemberRole = (projectId: string, userId: string, role: ProjectMemberRole | null) =>
    lambdaClient.projectReview.setMemberRole.mutate({ projectId, userId, role });

  transferProject = (projectId: string, userId: string) =>
    lambdaClient.projectReview.transferProject.mutate({ projectId, userId });
}

export const projectReviewService = new ProjectReviewService();
