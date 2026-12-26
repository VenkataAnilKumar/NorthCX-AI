export const projectReviewKeys = {
  members: (projectId: string) => ['projectReview:members', projectId] as const,
};
