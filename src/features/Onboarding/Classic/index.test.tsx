import { CLASSIC_ONBOARDING_MAX_STEP } from '@northcx/types';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ClassicOnboardingPage from './index';

const metrics = vi.hoisted(() => ({
  trackOnboardingCompleted: vi.fn(),
  trackOnboardingStepCompleted: vi.fn(),
  trackOnboardingStepViewed: vi.fn(),
}));

const mocks = vi.hoisted(() => ({
  commonStepsCompleted: true,
  currentStep: 1,
  enableComposio: true,
  finishOnboarding: vi.fn(async () => {}),
  goToNextStep: vi.fn(),
  isUserStateInit: true,
  serverConfigInit: true,
  setOnboardingStep: vi.fn(),
}));

vi.mock('@/components/Loading/BrandTextLoading', () => ({
  default: ({ debugId }: { debugId: string }) => <div>Loading:{debugId}</div>,
}));

vi.mock('@/features/Onboarding/Layout', () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/features/Onboarding/steps/FullNameStep', () => ({
  default: ({ onBack, onNext }: { onBack: () => void; onNext: () => void }) => (
    <div>
      FullNameStep
      <button type="button" onClick={onBack}>
        full-name-back
      </button>
      <button type="button" onClick={onNext}>
        full-name-next
      </button>
    </div>
  ),
}));

vi.mock('@/features/Onboarding/steps/InterestsStep', () => ({
  default: ({ onBack, onNext }: { onBack: () => void; onNext: () => void }) => (
    <div>
      InterestsStep
      <button type="button" onClick={onBack}>
        interests-back
      </button>
      <button type="button" onClick={onNext}>
        interests-next
      </button>
    </div>
  ),
}));

vi.mock('@/features/Onboarding/steps/ProSettingsStep', () => ({
  default: ({ onBack, onNext }: { onBack: () => void; onNext: () => void }) => (
    <div>
      ProSettingsStep
      <button type="button" onClick={onBack}>
        pro-back
      </button>
      <button type="button" onClick={onNext}>
        pro-next
      </button>
    </div>
  ),
}));

vi.mock('@/services/onboardingMetrics', () => ({
  trackOnboardingCompleted: metrics.trackOnboardingCompleted,
  trackOnboardingStepCompleted: metrics.trackOnboardingStepCompleted,
  trackOnboardingStepViewed: metrics.trackOnboardingStepViewed,
}));

vi.mock('@/store/serverConfig', () => ({
  serverConfigSelectors: {
    enableComposio: (s: { serverConfig: { enableComposio?: boolean } }) =>
      s.serverConfig.enableComposio || false,
  },
  useServerConfigStore: <T,>(
    selector: (state: {
      serverConfig: { enableComposio: boolean };
      serverConfigInit: boolean;
    }) => T,
  ) =>
    selector({
      serverConfig: { enableComposio: mocks.enableComposio },
      serverConfigInit: mocks.serverConfigInit,
    }),
}));

vi.mock('@/store/user', () => ({
  useUserStore: <T,>(
    selector: (state: {
      commonStepsCompleted: boolean;
      currentStep: number;
      finishOnboarding: () => Promise<void>;
      goToNextStep: () => void;
      isUserStateInit: boolean;
      setOnboardingStep: (step: number) => void;
    }) => T,
  ) =>
    selector({
      commonStepsCompleted: mocks.commonStepsCompleted,
      currentStep: mocks.currentStep,
      finishOnboarding: mocks.finishOnboarding,
      goToNextStep: mocks.goToNextStep,
      isUserStateInit: mocks.isUserStateInit,
      setOnboardingStep: mocks.setOnboardingStep,
    }),
}));

vi.mock('@/store/user/selectors', () => ({
  onboardingSelectors: {
    commonStepsCompleted: (s: { commonStepsCompleted: boolean }) => s.commonStepsCompleted,
    currentStep: (s: { currentStep: number }) => s.currentStep,
  },
}));

const renderClassic = () =>
  render(
    <MemoryRouter initialEntries={['/onboarding/classic']}>
      <Routes>
        <Route element={<ClassicOnboardingPage />} path="/onboarding/classic" />
        <Route element={<div>app</div>} path="/" />
        <Route element={<div>shared steps</div>} path="/onboarding" />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  mocks.commonStepsCompleted = true;
  mocks.currentStep = 1;
  mocks.enableComposio = true;
  mocks.finishOnboarding.mockClear();
  mocks.goToNextStep.mockReset();
  mocks.isUserStateInit = true;
  mocks.serverConfigInit = true;
  mocks.setOnboardingStep.mockReset();
  metrics.trackOnboardingStepCompleted.mockReset();
  metrics.trackOnboardingStepViewed.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('ClassicOnboardingPage', () => {
  it('tracks the current classic step view', async () => {
    renderClassic();

    await waitFor(() =>
      expect(metrics.trackOnboardingStepViewed).toHaveBeenCalledWith({
        flow: 'classic',
        step: 'fullname',
        stepIndex: 1,
      }),
    );
  });

  it('tracks FullName completion before moving forward', () => {
    renderClassic();
    fireEvent.click(screen.getByText('full-name-next'));

    expect(metrics.trackOnboardingStepCompleted).toHaveBeenCalledWith({
      flow: 'classic',
      step: 'fullname',
      stepIndex: 1,
    });
    expect(mocks.goToNextStep).toHaveBeenCalledTimes(1);
  });

  it('finishes after interests without Composio', async () => {
    mocks.currentStep = 2;
    mocks.enableComposio = false;

    renderClassic();
    fireEvent.click(screen.getByText('interests-next'));

    expect(await screen.findByText('app')).toBeInTheDocument();
    expect(mocks.finishOnboarding).toHaveBeenCalledTimes(1);
    expect(mocks.goToNextStep).not.toHaveBeenCalled();
  });

  it('asks for ProSettings after interests with Composio, then finishes', async () => {
    mocks.currentStep = 2;
    const { unmount } = renderClassic();
    fireEvent.click(screen.getByText('interests-next'));
    expect(mocks.goToNextStep).toHaveBeenCalledTimes(1);
    expect(mocks.finishOnboarding).not.toHaveBeenCalled();
    unmount();

    mocks.currentStep = CLASSIC_ONBOARDING_MAX_STEP;
    renderClassic();
    fireEvent.click(screen.getByText('pro-next'));
    expect(await screen.findByText('app')).toBeInTheDocument();
    expect(mocks.finishOnboarding).toHaveBeenCalledTimes(1);
  });

  it('does not finish before knowing whether ProSettings applies', () => {
    mocks.currentStep = 2;
    mocks.enableComposio = false;
    mocks.serverConfigInit = false;

    renderClassic();
    fireEvent.click(screen.getByText('interests-next'));

    expect(mocks.goToNextStep).toHaveBeenCalledTimes(1);
    expect(mocks.finishOnboarding).not.toHaveBeenCalled();
  });

  it('shows loading at ProSettings until server config initializes', () => {
    mocks.currentStep = 3;
    mocks.serverConfigInit = false;

    renderClassic();

    expect(screen.getByText('Loading:ClassicOnboarding/serverConfig')).toBeInTheDocument();
  });

  it.each([
    [3, false, 'InterestsStep'],
    [4, false, 'InterestsStep'],
    [7, true, 'ProSettingsStep'],
  ])('shows a real step for saved step %i (Composio: %s)', (saved, composio, shown) => {
    mocks.currentStep = saved;
    mocks.enableComposio = composio;

    renderClassic();

    expect(screen.getByText(shown)).toBeInTheDocument();
  });

  it('goes back one step from where the person is, not from an old saved step', () => {
    mocks.currentStep = 4;
    mocks.enableComposio = false;

    renderClassic();
    fireEvent.click(screen.getByText('interests-back'));

    expect(mocks.setOnboardingStep).toHaveBeenCalledWith(1);
  });

  it('returns to the shared steps while they are incomplete', () => {
    mocks.commonStepsCompleted = false;

    renderClassic();

    expect(screen.getByText('shared steps')).toBeInTheDocument();
  });
});
