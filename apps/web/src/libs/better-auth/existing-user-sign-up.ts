import { type BetterAuthOptions } from 'better-auth/minimal';

import { appEnv } from '@/envs/app';
import { getExistingAccountEmailTemplate } from '@/libs/better-auth/email-templates/existing-account';
import { EmailService } from '@/server/services/email';

type SecondaryStorage = NonNullable<BetterAuthOptions['secondaryStorage']>;
type OnExistingUserSignUp = NonNullable<
  NonNullable<BetterAuthOptions['emailAndPassword']>['onExistingUserSignUp']
>;

/**
 * At most one notice per account in this window, so repeated sign-up attempts with the same
 * email (a user retrying, or someone abusing the form) cannot flood the owner's inbox.
 */
export const EXISTING_USER_SIGN_UP_NOTICE_WINDOW_SECONDS = 15 * 60;

const getNoticeKey = (userId: string) => `existing-user-sign-up-notice:${userId}`;

/**
 * With email verification required, Better Auth answers a sign-up for an existing email with
 * the same "verification email sent" response as a new account, so the page never reveals
 * which emails are registered. Without this hook no email went out at all, and the owner
 * waited for a verification email that never came. This tells them to sign in instead.
 */
export const createExistingUserSignUpNotifier =
  (secondaryStorage?: SecondaryStorage): OnExistingUserSignUp =>
  async ({ user }) => {
    try {
      const signInUrl = new URL('/signin', appEnv.APP_URL);
      signInUrl.searchParams.set('email', user.email);

      const template = getExistingAccountEmailTemplate({
        emailVerified: user.emailVerified,
        signInUrl: signInUrl.toString(),
      });

      if (secondaryStorage) {
        /**
         * `increment` is the storage's only atomic claim, so a burst of concurrent attempts sends
         * one email. The claim cannot be released (the Redis storage keeps counters where
         * `delete` does not reach), so a failed send waits out the window before a retry.
         */
        const attempts = await secondaryStorage.increment(
          getNoticeKey(user.id),
          EXISTING_USER_SIGN_UP_NOTICE_WINDOW_SECONDS,
        );
        if (attempts > 1) return;
      }

      await new EmailService().sendMail({ to: user.email, ...template });
    } catch (error) {
      /**
       * Better Auth may await this hook inside the sign-up request. A failure must not turn the
       * generic success response into an error, which would reveal that the email exists.
       */
      console.error(
        `[Better Auth] Failed to send the existing-account sign-up notice to user ${user.id}:`,
        error,
      );
    }
  };
