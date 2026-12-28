'use client';

import { Flexbox } from '@lobehub/ui';
import type { ReactNode } from 'react';

import NavHeader from '@/features/NavHeader';

import LearningOff from './LearningOff';
import { useSelfLearningSurface } from './useSelfLearningSurface';

export { default as SelfLearningOff } from './LearningOff';
export { useSelfLearningSurface } from './useSelfLearningSurface';

/**
 * Route-level gate for the Self-evolving pages, matching My rules: a deep link opens the page
 * only when the review surfaces are on, and otherwise says that learning is off.
 */
const SelfLearningSurfaceGate = ({ children }: { children: ReactNode }) => {
  const { enabled, ready } = useSelfLearningSurface();

  if (enabled) return children;
  // The preference arrives with the user state; wait for it instead of flashing the notice.
  if (!ready) return null;

  return (
    <Flexbox height={'100%'} width={'100%'}>
      <NavHeader />
      <LearningOff />
    </Flexbox>
  );
};

export default SelfLearningSurfaceGate;
