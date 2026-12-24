import type {
  NorthCXCoachingNote,
  NorthCXOpinion,
  NorthCXQualityResults,
  NorthCXReviewInput,
  NorthCXReviewItem,
  NorthCXScorecard,
  NorthCXScorecardInput,
} from '@northcx/types';

import { daysAgo, MODEL_TIMEOUT_MS, NorthCXClient } from '@/server/northcx/shared/client';

/** The most conversations NorthCX lists for review at once. */
const MAX_REVIEWS = 200;

/** What the agent server offers the quality tab. */
export class QualityApi extends NorthCXClient {
  /** Conversations that need a look, most worrying first, or those that have had one. */
  reviewQueue = async ({
    agentId,
    days,
    reviewed,
  }: {
    agentId?: string;
    days: number;
    reviewed: boolean;
  }) => {
    // The scorecard sets how many ordinary conversations join the flagged ones.
    const sample = reviewed ? 1 : (await this.scorecard()).sample;
    const query = new URLSearchParams({
      from: daysAgo(days),
      includeReviewed: String(reviewed),
      limit: String(MAX_REVIEWS),
      sample: String(sample),
    });
    if (agentId) query.set('agent', agentId);
    const { queue } = await this.request<{ queue: NorthCXReviewItem[] }>(
      `/v1/reviews/queue?${query}`,
    );
    return {
      items: reviewed ? queue.filter(({ review }) => review) : queue,
      more: queue.length >= MAX_REVIEWS,
    };
  };

  review = (sessionId: string, review: NorthCXReviewInput) =>
    this.request<{ saved: boolean }>(
      `/v1/sessions/${encodeURIComponent(sessionId)}/review`,
      review,
      { method: 'PUT' },
    );

  qualityResults = async (days: number): Promise<NorthCXQualityResults> => {
    const [reviews, scores, calibration] = await Promise.all([
      this.request<NorthCXQualityResults['reviews']>(
        `/v1/insights/review-quality?from=${daysAgo(days)}`,
      ),
      this.request<NorthCXQualityResults['scores']>(`/v1/quality/scorecards?days=${days}`),
      this.request<NorthCXQualityResults['calibration']>(`/v1/quality/calibration?days=${days}`),
    ]);
    return { calibration, reviews, scores };
  };

  scorecard = () => this.request<NorthCXScorecard>('/v1/quality/rubric');

  saveScorecard = (scorecard: NorthCXScorecardInput) =>
    this.request<NorthCXScorecard>('/v1/quality/rubric', scorecard, { method: 'PUT' });

  resetScorecard = () =>
    this.request<{ reset: boolean }>('/v1/quality/rubric', undefined, { method: 'DELETE' });

  /** Asks the AI model. NorthCX sends it the conversation with personal data masked. */
  opinion = (sessionId: string) =>
    this.request<NorthCXOpinion>('/v1/quality/judge', { sessionId }, { timeout: MODEL_TIMEOUT_MS });

  coachingNotes = async (sessionId?: string) =>
    (
      await this.request<{ notes: NorthCXCoachingNote[] }>(
        `/v1/quality/coaching${sessionId ? `?${new URLSearchParams({ sessionId })}` : ''}`,
      )
    ).notes;

  addCoachingNote = (note: { about: string; note: string; sessionId: string }) =>
    this.request<NorthCXCoachingNote>('/v1/quality/coaching', note);

  deleteCoachingNote = (id: string) =>
    this.request<{ deleted: boolean }>(
      `/v1/quality/coaching/${encodeURIComponent(id)}`,
      undefined,
      {
        method: 'DELETE',
      },
    );
}
