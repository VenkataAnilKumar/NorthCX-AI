import { MessageModel } from '@/database/models/message';
import { SessionModel } from '@/database/models/session';
import { UserModel } from '@/database/models/user';
import { authedProcedure } from '@/libs/trpc/lambda';
import { serverDatabase } from '@/libs/trpc/lambda/middleware';
import { FileService } from '@/server/services/file';
import { OnboardingService } from '@/server/services/onboarding';

export const userProcedure = authedProcedure.use(serverDatabase).use(async ({ ctx, next }) => {
  return next({
    ctx: {
      fileService: new FileService(ctx.serverDB, ctx.userId),
      // workspace-audit: intentionally personal-scoped (no workspaceId). These models
      // only feed `getUserState`'s user-lifetime onboarding gates (hasConversation /
      // canEnablePWAGuide / canEnableTrace), which are per-user, not per-workspace.
      messageModel: new MessageModel(ctx.serverDB, ctx.userId),
      createOnboardingService: () => new OnboardingService(ctx.serverDB, ctx.userId),
      sessionModel: new SessionModel(ctx.serverDB, ctx.userId),
      userModel: new UserModel(ctx.serverDB, ctx.userId),
    },
  });
});
