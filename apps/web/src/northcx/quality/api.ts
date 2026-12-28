import type { NorthCXReviewInput, NorthCXScorecardInput } from '@northcx/types';

import { lambdaClient } from '@/northcx/shared/client';

export const api = {
  addCoachingNote: (note: { about: string; note: string; sessionId: string }) =>
    lambdaClient.northcx.addCoachingNote.mutate(note),
  coachingNotes: (sessionId?: string) => lambdaClient.northcx.coachingNotes.query({ sessionId }),
  deleteCoachingNote: (id: string) => lambdaClient.northcx.deleteCoachingNote.mutate({ id }),
  opinion: (sessionId: string) => lambdaClient.northcx.opinion.mutate({ sessionId }),
  qualityResults: (days: number) => lambdaClient.northcx.qualityResults.query({ days }),
  resetScorecard: () => lambdaClient.northcx.resetScorecard.mutate(),
  review: (sessionId: string, review: NorthCXReviewInput) =>
    lambdaClient.northcx.review.mutate({ ...review, sessionId }),
  reviewQueue: (filter: { agentId?: string; days: number; reviewed: boolean }) =>
    lambdaClient.northcx.reviewQueue.query(filter),
  saveScorecard: (scorecard: NorthCXScorecardInput) =>
    lambdaClient.northcx.saveScorecard.mutate(scorecard),
  scorecard: () => lambdaClient.northcx.scorecard.query(),
};
