'use client';

import { Flexbox } from '@lobehub/ui';
import { CLASSIC_ONBOARDING_MAX_STEP } from '@northcx/types';
import { memo, useCallback, useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router';

import Loading from '@/components/Loading/BrandTextLoading';
import OnboardingContainer from '@/features/Onboarding/Layout';
import FullNameStep from '@/features/Onboarding/steps/FullNameStep';
import InterestsStep from '@/features/Onboarding/steps/InterestsStep';
import ProSettingsStep from '@/features/Onboarding/steps/ProSettingsStep';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useSingleton } from '@/hooks/useSingleton';
import {
  trackOnboardingCompleted,
  trackOnboardingStepCompleted,
  trackOnboardingStepViewed,
} from '@/services/onboardingMetrics';
import { serverConfigSelectors, useServerConfigStore } from '@/store/serverConfig';
import { useUserStore } from '@/store/user';
import { onboardingSelectors } from '@/store/user/selectors';
import { resolvePostOnboardingTargetUrl } from '@/utils/onboardingRedirect';

const FULL_NAME_STEP = 1;
const INTERESTS_STEP = 2;
const PRO_SETTINGS_STEP = CLASSIC_ONBOARDING_MAX_STEP;

const CLASSIC_STEP_TRACKING = {
  [FULL_NAME_STEP]: { flow: 'classic', step: 'fullname', stepIndex: 1 },
  [INTERESTS_STEP]: { flow: 'classic', step: 'interests', stepIndex: 2 },
  [PRO_SETTINGS_STEP]: { flow: 'classic', step: 'prosettings', stepIndex: 3 },
} as const;

const ClassicOnboardingPage = memo(() => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [
    isUserStateInit,
    commonStepsCompleted,
    savedStep,
    goToNextStep,
    setOnboardingStep,
    finishOnboarding,
  ] = useUserStore((s) => [
    s.isUserStateInit,
    onboardingSelectors.commonStepsCompleted(s),
    onboardingSelectors.currentStep(s),
    s.goToNextStep,
    s.setOnboardingStep,
    s.finishOnboarding,
  ]);
  const enableComposio = useServerConfigStore(serverConfigSelectors.enableComposio);
  const serverConfigInit = useServerConfigStore((s) => s.serverConfigInit);
  const viewedStepKeys = useSingleton(() => new Set<string>());

  // ProSettings only connects outside apps, so it needs Composio. A saved step past the last one
  // (an earlier version had more steps) lands on the last.
  const lastStep = enableComposio ? PRO_SETTINGS_STEP : INTERESTS_STEP;
  const isStepKnown = savedStep <= INTERESTS_STEP || serverConfigInit;
  const step = Math.min(savedStep, lastStep) as keyof typeof CLASSIC_STEP_TRACKING;

  useEffect(() => {
    if (!isUserStateInit || !commonStepsCompleted || !isStepKnown) return;

    const payload = CLASSIC_STEP_TRACKING[step];
    if (!payload || viewedStepKeys.has(payload.step)) return;

    viewedStepKeys.add(payload.step);
    trackOnboardingStepViewed(payload);
  }, [commonStepsCompleted, isStepKnown, isUserStateInit, step, viewedStepKeys]);

  const goNext = useCallback(async () => {
    trackOnboardingStepCompleted(CLASSIC_STEP_TRACKING[step]);

    if (!serverConfigInit || step < lastStep) {
      goToNextStep();
      return;
    }

    await finishOnboarding();
    // Restore the original signup target (threaded through onboarding), if any
    const targetUrl = resolvePostOnboardingTargetUrl();
    trackOnboardingCompleted({ flow: 'classic', targetUrl });
    navigate(targetUrl);
  }, [finishOnboarding, goToNextStep, lastStep, navigate, serverConfigInit, step]);

  // FullNameStep is the branch's first step, so its back button leaves the
  // branch and re-enters the shared prefix's ResponseLanguageStep (step 2).
  const goBack = useCallback(() => {
    if (step === FULL_NAME_STEP) navigate('/onboarding?step=2', { replace: true });
    else void setOnboardingStep(step - 1);
  }, [navigate, setOnboardingStep, step]);

  if (!isUserStateInit) {
    return <Loading debugId="ClassicOnboarding" />;
  }

  if (!commonStepsCompleted) {
    return <Navigate replace to="/onboarding" />;
  }

  const renderStep = () => {
    if (!isStepKnown) return <Loading debugId="ClassicOnboarding/serverConfig" />;

    switch (step) {
      case FULL_NAME_STEP: {
        return <FullNameStep onBack={goBack} onNext={goNext} />;
      }
      case INTERESTS_STEP: {
        return <InterestsStep onBack={goBack} onNext={goNext} />;
      }
      case PRO_SETTINGS_STEP: {
        return <ProSettingsStep onBack={goBack} onNext={goNext} />;
      }
      default: {
        return null;
      }
    }
  };

  return (
    <OnboardingContainer>
      <Flexbox gap={24} paddingInline={isMobile ? 16 : 0} style={{ maxWidth: 600, width: '100%' }}>
        {renderStep()}
      </Flexbox>
    </OnboardingContainer>
  );
});

ClassicOnboardingPage.displayName = 'ClassicOnboardingPage';

export default ClassicOnboardingPage;
