import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ONBOARDING_METRICS_EVENTS,
  ONBOARDING_METRICS_SPM,
  setOnboardingAnalyticsClient,
  trackOnboardingCompleted,
  trackOnboardingStarted,
  trackOnboardingStepCompleted,
  trackOnboardingStepViewed,
} from './index';

const analyticsMocks = vi.hoisted(() => ({
  track: vi.fn(),
}));

vi.mock('@/libs/analytics/client', () => ({
  analyticsClient: { track: analyticsMocks.track },
}));

describe('onboardingMetrics', () => {
  const track = vi.fn();

  beforeEach(() => {
    track.mockReset();
    analyticsMocks.track.mockReset();
    setOnboardingAnalyticsClient({ track });
  });

  it('fires onboarding_step_viewed with flow, step and stepIndex', () => {
    trackOnboardingStepViewed({
      flow: 'common',
      step: 'telemetry',
      stepIndex: 1,
    });

    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith({
      name: ONBOARDING_METRICS_EVENTS.STEP_VIEWED,
      properties: {
        flow: 'common',
        spm: ONBOARDING_METRICS_SPM.STEP_VIEWED,
        step: 'telemetry',
        stepIndex: 1,
      },
    });
  });

  it('fires onboarding_started with the versioned session context', () => {
    trackOnboardingStarted({
      flow: 'web',
      onboarding_session_id: 'session-1',
      onboarding_version: 2,
    });

    expect(track).toHaveBeenCalledWith({
      name: ONBOARDING_METRICS_EVENTS.STARTED,
      properties: {
        flow: 'web',
        onboarding_session_id: 'session-1',
        onboarding_version: 2,
        spm: ONBOARDING_METRICS_SPM.STARTED,
      },
    });
  });

  it('fires onboarding_step_completed with extra step context', () => {
    trackOnboardingStepCompleted({
      action: 'auto_skip',
      flow: 'classic',
      skipped: true,
      step: 'prosettings',
      stepIndex: 3,
    });

    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith({
      name: ONBOARDING_METRICS_EVENTS.STEP_COMPLETED,
      properties: {
        action: 'auto_skip',
        flow: 'classic',
        skipped: true,
        spm: ONBOARDING_METRICS_SPM.STEP_COMPLETED,
        step: 'prosettings',
        stepIndex: 3,
      },
    });
  });

  it('fires onboarding_completed with the branch flow and targetUrl', () => {
    trackOnboardingCompleted({
      flow: 'classic',
      targetUrl: '/',
    });

    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith({
      name: ONBOARDING_METRICS_EVENTS.COMPLETED,
      properties: {
        flow: 'classic',
        spm: ONBOARDING_METRICS_SPM.COMPLETED,
        targetUrl: '/',
      },
    });
  });

  it('falls back to the deferred analytics client when no explicit client is configured', () => {
    const singletonTrack = analyticsMocks.track;
    setOnboardingAnalyticsClient(null);

    trackOnboardingStepViewed({
      flow: 'classic',
      step: 'fullname',
      stepIndex: 1,
    });

    expect(singletonTrack).toHaveBeenCalledTimes(1);
    expect(singletonTrack).toHaveBeenCalledWith({
      name: ONBOARDING_METRICS_EVENTS.STEP_VIEWED,
      properties: {
        flow: 'classic',
        spm: ONBOARDING_METRICS_SPM.STEP_VIEWED,
        step: 'fullname',
        stepIndex: 1,
      },
    });
  });

  it('is a no-op when no analytics client is configured', () => {
    setOnboardingAnalyticsClient(null);
    expect(() =>
      trackOnboardingStepViewed({ flow: 'classic', step: 'fullname', stepIndex: 1 }),
    ).not.toThrow();
  });

  it('swallows analytics errors so the caller never observes them', () => {
    setOnboardingAnalyticsClient({
      track: () => {
        throw new Error('boom');
      },
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() =>
      trackOnboardingStepViewed({ flow: 'classic', step: 'fullname', stepIndex: 1 }),
    ).not.toThrow();

    error.mockRestore();
  });
});
