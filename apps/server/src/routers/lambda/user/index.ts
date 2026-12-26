import { mergeRouters } from '@/libs/trpc/lambda';

import { onboardingRouter } from './onboarding';
import { profileRouter } from './profile';
import { sessionRouter } from './session';
import { settingsRouter } from './settings';

export const userRouter = mergeRouters(
  profileRouter,
  settingsRouter,
  onboardingRouter,
  sessionRouter,
);

export type UserRouter = typeof userRouter;
